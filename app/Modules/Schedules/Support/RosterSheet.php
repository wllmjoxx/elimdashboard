<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\EventPosition;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use OpenSpout\Common\Entity\Cell\EmptyCell;
use OpenSpout\Common\Entity\Cell\FormulaCell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Border;
use OpenSpout\Common\Entity\Style\BorderPart;
use OpenSpout\Common\Entity\Style\CellAlignment;
use OpenSpout\Common\Entity\Style\Color;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Reader\XLSX\Reader;
use OpenSpout\Writer\XLSX\Entity\SheetView;
use OpenSpout\Writer\XLSX\Writer;
use Throwable;

/**
 * Filling a month: an Excel sheet where every post has a list of the team's
 * people to pick from, read back into a draft. The draft is kept with the
 * month, checked on every change, and only becomes the schedule when its
 * maker is done with it.
 */
class RosterSheet
{
    /** First cell of a sheet with the services side by side. */
    private const MARK = 'JADWAL';

    /** Code, kind, name, date, time and check of each service. */
    private const HEAD_ROWS = 6;

    /** Columns before the names in the older sheet, one line per post. */
    private const OLD_COLUMNS = 9;

    private const COLORS = ['D9EAD3', 'D0E0E3', 'FFE7CC', 'EAD9F2', 'FFF2CC', 'F8D7DA'];

    public function __construct(
        private readonly Rosters $rosters,
        private readonly RosterStats $stats,
    ) {}

    /**
     * Writes the template (with people already assigned) to a temp file.
     */
    public function template(Roster $roster): string
    {
        $needs = $this->needs($roster);

        if ($needs->isEmpty()) {
            if (! ScheduleSettings::postsReady($roster->team)) {
                throw ValidationException::withMessages(['roster' => 'Isi posisi petugas tiap ibadah dulu, lalu unduh templatenya.']);
            }

            $this->rosters->generate($roster);
            $needs = $this->needs($roster);
        }

        $labels = $this->labels(TeamPeople::active($roster->team));

        if ($labels === []) {
            throw ValidationException::withMessages(['roster' => 'Daftarkan anggota tim dulu. Nama mereka jadi pilihan di template.']);
        }

        if ($needs->isEmpty()) {
            throw ValidationException::withMessages(['roster' => "Belum ada ibadah di {$roster->label()}."]);
        }

        // Services side by side, posts below each other; a post that takes
        // more people somewhere has a line for each.
        $events = $needs->pluck('event')->unique('id')->values();
        $needed = $needs->mapWithKeys(fn (EventPosition $need) => [$this->code($need->event_id, $need->position_id) => $need->needed]);
        $lines = $needs->groupBy('position_id')
            ->sortBy(fn (Collection $posts) => [$posts->first()->position->sort, $posts->first()->position->name])
            ->flatMap(fn (Collection $posts) => array_map(fn (int $slot) => [
                'position' => $posts->first()->position,
                'slot' => $slot,
                'slots' => (int) $posts->max('needed'),
            ], range(0, max(1, (int) $posts->max('needed')) - 1)))
            ->values();

        $first = self::HEAD_ROWS + 1;
        $last = self::HEAD_ROWS + $lines->count();
        [$start, $end] = [$this->column(2), $this->column($events->count() + 1)];
        $path = tempnam(sys_get_temp_dir(), 'jadwal').'.xlsx';

        $writer = new Writer;
        $writer->openToFile($path);
        $sheet = $writer->getCurrentSheet();
        $sheet->setName('Jadwal');
        $sheet->setSheetView((new SheetView)->setFreezeRow($first)->setFreezeColumn('C'));
        $sheet->setColumnWidth(10, 1);
        $sheet->setColumnWidth(30, 2);
        $sheet->setColumnWidthForRange(24, 3, $events->count() + 2);

        // Explicit colours: Excel's dark mode paints cells without a fill
        // black, which hid the (black) text of the downloaded template.
        $line = new Border(...array_map(fn (string $side) => new BorderPart($side, 'BFBFBF', Border::WIDTH_THIN), [Border::TOP, Border::BOTTOM, Border::LEFT, Border::RIGHT]));
        $style = fn (string $fill) => (new Style)->setFontColor(Color::BLACK)->setBackgroundColor($fill)->setBorder($line);
        $plain = $style(Color::WHITE);
        $post = $style('B7E1CD')->setFontBold();
        // Not at this service: nothing to fill in.
        $shut = $style(Color::BLACK);

        // Every service its own colour, the same one each week.
        $colors = $events->pluck('name')->unique()->values()->flip()->map(fn (int $i) => self::COLORS[$i % count(self::COLORS)]);
        $regular = $this->stats->regularNames($roster->team);
        $assigned = $this->assigned($roster);

        // Text cells on purpose: a name like "=1+1" must never be a formula.
        $header = function (string $code, string $title, callable $text, bool $bold = false) use ($events, $colors, $style, $post): Row {
            return new Row([
                new StringCell($code, $post),
                new StringCell($title, $post),
                ...$events->map(function (ScheduleEvent $event) use ($text, $colors, $style, $bold) {
                    $look = $style($colors[$event->name])->setCellAlignment(CellAlignment::CENTER);

                    return new StringCell($text($event), $bold ? $look->setFontBold() : $look);
                })->all(),
            ]);
        };
        $writer->addRow($header(self::MARK, 'Kode', fn (ScheduleEvent $event) => "J{$event->id}"));
        $writer->addRow($header('', 'Jenis', fn (ScheduleEvent $event) => $this->stats->isRegular($event, $regular) ? 'Ibadah Raya' : 'Komisi'));
        $writer->addRow($header('', 'Ibadah', fn (ScheduleEvent $event) => $event->name, true));
        $writer->addRow($header('', 'Tanggal', fn (ScheduleEvent $event) => $event->local('starts_at')->translatedFormat('D, j M Y'), true));
        $writer->addRow($header('', 'Jam', fn (ScheduleEvent $event) => $event->local('starts_at')->format('H.i').', tiba '.$event->local('arrive_by')->format('H.i')));

        // Says at once how many are missing, or that a name is used twice on
        // one day.
        $all = "\${$start}\${$first}:\${$end}\${$last}";
        $writer->addRow(new Row([
            new StringCell('', $post),
            new StringCell('Cek', $post),
            ...$events->map(function (ScheduleEvent $event, int $index) use ($needs, $first, $last, $start, $end, $all, $plain) {
                $column = $this->column($index + 2);
                $own = "{$column}{$first}:{$column}{$last}";
                $takes = (int) $needs->where('event_id', $event->id)->sum('needed');

                return new FormulaCell(
                    "=IF(SUMPRODUCT((\${$start}\$4:\${$end}\$4={$column}\$4)*({$all}<>\"\")*(COUNTIF({$own},{$all})>0))>COUNTA({$own}),\"Jadwal bentrok\","
                        ."IF(COUNTA({$own})<{$takes},({$takes}-COUNTA({$own}))&\" belum diassign\",\"Lengkap\"))",
                    $plain->setCellAlignment(CellAlignment::CENTER),
                );
            })->all(),
        ]));

        foreach ($lines as $item) {
            $position = $item['position'];
            $cells = [
                new StringCell("P{$position->id}", $post),
                new StringCell($position->name.($item['slots'] > 1 ? ' '.($item['slot'] + 1) : ''), $post),
            ];

            foreach ($events as $event) {
                $code = $this->code($event->id, $position->id);

                if ($item['slot'] >= ($needed[$code] ?? 0)) {
                    $cells[] = new EmptyCell(null, $shut);

                    continue;
                }

                $name = $labels[$assigned[$code][$item['slot']] ?? 0] ?? '';
                $cells[] = $name !== '' ? new StringCell($name, $plain) : new EmptyCell(null, $plain);
            }

            $writer->addRow(new Row($cells));
        }

        $writer->addNewSheetAndMakeItCurrent()->setName('Anggota');
        $writer->getCurrentSheet()->setColumnWidth(32, 1);
        $writer->getCurrentSheet()->setColumnWidthForRange(14, 2, 3);
        $writer->addRow(new Row(array_map(fn (string $text) => new StringCell($text, $post), ['Nama anggota', 'Ibadah Raya', 'Komisi'])));

        // Counts along while the schedule is being filled in.
        foreach (array_values($labels) as $index => $label) {
            $count = fn (string $kind) => new FormulaCell(
                '=SUMPRODUCT((Jadwal!'.$all.'=$A'.($index + 2).')*(Jadwal!$'.$start.'$2:$'.$end.'$2="'.$kind.'"))',
                $plain,
            );
            $writer->addRow(new Row([new StringCell($label, $plain), $count('Ibadah Raya'), $count('Komisi')]));
        }

        // Opens on the schedule, not on the list of names.
        $writer->setCurrentSheet($sheet);
        $writer->close();

        // Only the cells a post really has take a name.
        $open = $lines->flatMap(fn (array $item, int $row) => $events
            ->map(fn (ScheduleEvent $event, int $index) => $item['slot'] < ($needed[$this->code($event->id, $item['position']->id)] ?? 0) ? $this->column($index + 2).($first + $row) : null)
            ->filter());
        $this->addPickers($path, $open->implode(' '), [$start, $end, $first, $last], count($labels) + 1);

        return $path;
    }

    /**
     * Reads a filled sheet into the month's draft.
     *
     * @return array{rows: int, skipped: int}
     */
    public function upload(Roster $roster, UploadedFile $file, User $by): array
    {
        $this->rosters->ensureEditable($roster);

        $lines = $this->read($file);

        if (trim((string) ($lines[0][0] ?? '')) === self::MARK) {
            $lines = $this->unfold($roster, $lines);
        }

        // Names start after the last fixed column (older sheets had no "Cek").
        $from = collect($lines[0] ?? [])->search(fn ($title) => preg_match('/^(petugas|email) 1$/i', trim((string) $title)) === 1);
        $known = $this->needs($roster)->map(fn (EventPosition $need) => $this->code($need->event_id, $need->position_id))->flip();
        $draft = [];
        $skipped = 0;

        foreach (array_slice($lines, 1) as $cells) {
            $code = trim((string) ($cells[0] ?? ''));

            if ($code === '') {
                continue;
            }

            if (! $known->has($code)) {
                $skipped++;

                continue;
            }

            $draft[$code] = $this->clean(array_slice($cells, $from === false ? self::OLD_COLUMNS : (int) $from));
        }

        if ($draft === []) {
            throw ValidationException::withMessages(['file' => $skipped > 0
                ? "Ini bukan template {$roster->label()}. Unduh template bulan ini, isi, lalu unggah."
                : 'Berkas tidak berisi baris jadwal.']);
        }

        $this->store($roster, $draft, $by);

        return ['rows' => count($draft), 'skipped' => $skipped];
    }

    /**
     * The sheet with services side by side, as one line per post: code, then
     * the names.
     *
     * @param  list<list<mixed>>  $lines
     * @return list<list<mixed>>
     */
    private function unfold(Roster $roster, array $lines): array
    {
        $services = array_slice($lines[0], 2, null, true);
        $names = $this->directory(TeamMember::query()
            ->with('user:id,name,email')
            ->where('team_id', $roster->team_id)
            ->where('status', '!=', TeamMemberStatus::Left->value)
            ->get());
        $needs = $this->needs($roster)->mapWithKeys(fn (EventPosition $need) => [$this->code($need->event_id, $need->position_id) => true]);
        $posts = [];

        foreach (array_slice($lines, 1) as $cells) {
            $position = trim((string) ($cells[0] ?? ''));

            if (preg_match('/^P\d+$/', $position) !== 1) {
                continue;
            }

            foreach ($services as $column => $service) {
                $code = trim((string) $service)."-{$position}";
                $value = is_scalar($cells[$column] ?? null) ? trim((string) $cells[$column]) : '';

                // A blocked cell counts only when someone wrote in it.
                if ($value === '' && ! $needs->has($code)) {
                    continue;
                }

                // Several names in one cell, unless that is how one is called.
                $posts[$code] = [
                    ...($posts[$code] ?? []),
                    ...(isset($names[mb_strtolower($value)]) ? [$value] : (preg_split('/[,;\n]+/', $value) ?: [])),
                ];
            }
        }

        return [['Kode', 'Petugas 1'], ...array_map(fn (string $code, array $people) => [$code, ...$people], array_keys($posts), $posts)];
    }

    /**
     * Saves changed rows of the draft; the others stay as they are, so two
     * people can work on one month. The first change starts the draft.
     *
     * @param  list<array{code: string, people: list<mixed>}>  $rows
     */
    public function save(Roster $roster, array $rows, User $by): void
    {
        $this->rosters->ensureEditable($roster);

        $known = $this->needs($roster)->map(fn (EventPosition $need) => $this->code($need->event_id, $need->position_id))->flip();
        $changes = collect($rows)
            ->filter(fn (array $row) => $known->has($row['code']))
            ->mapWithKeys(fn (array $row) => [$row['code'] => $this->clean($row['people'])])
            ->all();

        DB::transaction(function () use ($roster, $changes, $by) {
            $fresh = Roster::query()->lockForUpdate()->findOrFail($roster->id);
            $this->store($roster, [...($fresh->draft ?? []), ...$changes], $by);
        });
    }

    public function discard(Roster $roster): void
    {
        $roster->forceFill(['draft' => null, 'draft_by' => null, 'draft_at' => null])->save();
    }

    /**
     * The draft with every post of the month, each name checked: in the
     * team, not on two posts the same day (any team), not on izin.
     *
     * @return array<string, mixed>|null
     */
    public function draft(Roster $roster): ?array
    {
        if ($roster->draft === null) {
            return null;
        }

        $needs = $this->needs($roster);
        $events = $needs->pluck('event')->keyBy('id');
        $regular = $this->stats->regularNames($roster->team);
        $members = TeamMember::query()
            ->with('user:id,name,email')
            ->where('team_id', $roster->team_id)
            ->where('status', '!=', TeamMemberStatus::Left->value)
            ->get();
        $people = $this->directory($members);
        $assigned = $this->assigned($roster);
        $rows = [];
        $days = [];

        foreach ($needs as $need) {
            $code = $this->code($need->event_id, $need->position_id);
            $day = $need->event->local('starts_at')->toDateString();
            $picked = [];

            $entries = array_key_exists($code, $roster->draft)
                ? $roster->draft[$code]
                : $members->whereIn('user_id', $assigned[$code] ?? [])->pluck('email')->all();

            foreach ($entries as $entry) {
                $member = $people[mb_strtolower($entry)] ?? null;
                $key = $member !== null ? $member->email : $entry;

                if (isset($picked[$key])) {
                    continue;
                }

                $active = $member?->status === TeamMemberStatus::Active && $member->user_id !== null;
                $picked[$key] = [
                    'key' => $key,
                    'userId' => $active ? $member->user_id : null,
                    'name' => $member?->user?->name ?? $entry,
                    'status' => $active ? 'ok' : 'error',
                    'message' => match (true) {
                        $active => null,
                        $member !== null => 'Akun belum aktif',
                        default => 'Tidak terdaftar sebagai anggota tim',
                    },
                ];

                if ($active) {
                    $days["{$member->user_id}|{$day}"][] = [$need->event_id, $need->position->name, $need->event->name];
                }
            }

            $rows[] = ['code' => $code, 'day' => $day, 'need' => $need, 'people' => array_values($picked)];
        }

        $elsewhere = $this->elsewhere($roster, $members->pluck('user_id')->filter()->all());
        $clashes = [];
        $problems = 0;

        foreach ($rows as &$row) {
            foreach ($row['people'] as &$person) {
                if ($person['userId'] === null) {
                    $problems++;

                    continue;
                }

                $key = "{$person['userId']}|{$row['day']}";
                $here = $row['need'];
                // The other posts of that day; the service only when it is another one.
                $others = [
                    ...collect($days[$key])
                        ->reject(fn (array $duty) => $duty[0] === $here->event_id && $duty[1] === $here->position->name)
                        ->map(fn (array $duty) => $duty[0] === $here->event_id ? $duty[1] : "{$duty[1]} di {$duty[2]}"),
                    ...($elsewhere['duties'][$key] ?? []),
                ];
                $notes = [];

                if ($others !== []) {
                    $clashes[$key] = true;
                    $notes[] = "Bentrok: {$here->position->name} dengan ".implode(', ', $others);
                }

                if (isset($elsewhere['leaves'][$key])) {
                    $notes[] = $elsewhere['leaves'][$key];
                }

                if ($notes !== []) {
                    $person['status'] = $others !== [] ? 'clash' : 'warning';
                    $person['message'] = implode('. ', $notes);
                }
            }

            unset($person);

            if (count($row['people']) > $row['need']->needed) {
                $problems++;
            }

            $row = [
                'code' => $row['code'],
                'eventId' => $row['need']->event_id,
                'position' => $row['need']->position->name,
                'needed' => $row['need']->needed,
                'people' => $row['people'],
                'error' => count($row['people']) > $row['need']->needed
                    ? "Petugas berlebih: butuh {$row['need']->needed}, terisi ".count($row['people']).'.'
                    : null,
            ];
        }

        unset($row);

        // Counted from the draft, so it moves with every change.
        $duties = [];

        foreach ($rows as $row) {
            foreach ($row['people'] as $person) {
                if ($person['userId'] !== null) {
                    $duties[] = ['userId' => $person['userId'], 'name' => $person['name'], 'event' => $events->get($row['eventId'])];
                }
            }
        }

        return [
            'people' => $this->stats->people($roster->team, $roster, collect(), $duties),
            'events' => $needs->pluck('event')->unique('id')->values()->map(fn (ScheduleEvent $event) => [
                'id' => $event->id,
                'name' => $event->name,
                'date' => $event->local('starts_at')->toDateString(),
                'dateLabel' => $event->local('starts_at')->translatedFormat('l, j F Y'),
                'startsAt' => $event->local('starts_at')->format('H:i'),
                'regular' => $this->stats->isRegular($event, $regular),
            ])->all(),
            'rows' => $rows,
            'errors' => $problems,
            'clashes' => count($clashes),
            'empty' => array_sum(array_map(fn (array $row) => max(0, $row['needed'] - count($row['people'])), $rows)),
            'savedAt' => $roster->draft_at?->toIso8601String(),
            'savedBy' => $roster->drafter?->name,
        ];
    }

    /**
     * Puts the draft into the schedule and clears it.
     */
    public function apply(Roster $roster, User $by): void
    {
        $this->rosters->ensureEditable($roster);
        $draft = $this->draft($roster);

        if ($draft === null) {
            throw ValidationException::withMessages(['roster' => 'Tidak ada draf untuk disimpan.']);
        }

        if ($draft['errors'] > 0) {
            throw ValidationException::withMessages(['roster' => 'Masih ada nama yang harus diperbaiki di draf.']);
        }

        $needs = $this->needs($roster)->keyBy(fn (EventPosition $need) => $this->code($need->event_id, $need->position_id));

        DB::transaction(function () use ($roster, $draft, $needs, $by) {
            foreach ($draft['rows'] as $row) {
                $need = $needs->get($row['code']);

                // Posts nobody touched keep their people, swaps included.
                if ($need !== null && array_key_exists($row['code'], $roster->draft ?? [])) {
                    $this->rosters->assign($need->event, $need->position, array_column($row['people'], 'userId'), $by);
                }
            }

            $this->discard($roster);
        });
    }

    /**
     * @param  array<string, list<string>>  $draft
     */
    private function store(Roster $roster, array $draft, User $by): void
    {
        $roster->forceFill(['draft' => $draft, 'draft_by' => $by->id, 'draft_at' => now()])->save();
        $roster->setRelation('drafter', $by);
    }

    /**
     * @param  array<int, mixed>  $cells
     * @return list<string>
     */
    private function clean(array $cells): array
    {
        return collect($cells)
            ->map(fn ($value) => is_scalar($value) ? mb_substr(trim((string) $value), 0, 255) : '')
            ->filter(fn (string $value) => $value !== '')
            ->unique()
            ->take(50)
            ->values()
            ->all();
    }

    /**
     * What a member is called in the sheet; namesakes get their email.
     *
     * @param  Collection<int, TeamMember>  $members
     * @return array<int, string> user id => label
     */
    private function labels(Collection $members): array
    {
        $names = $members->countBy(fn (TeamMember $member) => mb_strtolower(trim($member->user->name)));

        return $members->mapWithKeys(fn (TeamMember $member) => [
            $member->user_id => $names[mb_strtolower(trim($member->user->name))] > 1
                ? trim($member->user->name)." ({$member->email})"
                : trim($member->user->name),
        ])->all();
    }

    /**
     * Finds a member by what stands in a cell: sheet label, name or email.
     *
     * @param  Collection<int, TeamMember>  $members
     * @return array<string, TeamMember>
     */
    private function directory(Collection $members): array
    {
        $directory = $members->keyBy(fn (TeamMember $member) => mb_strtolower($member->email))->all();
        $named = $members->filter(fn (TeamMember $member) => $member->user !== null);

        foreach ($this->labels($named->where('status', TeamMemberStatus::Active)) as $userId => $label) {
            $directory[mb_strtolower($label)] = $named->firstWhere('user_id', $userId);
        }

        return $directory;
    }

    /**
     * People on duty this month.
     *
     * @return array<string, list<int>> row code => user ids
     */
    private function assigned(Roster $roster): array
    {
        return Assignment::query()
            ->whereHas('event', fn ($query) => $query->where('roster_id', $roster->id))
            ->where('status', AssignmentStatus::Assigned->value)
            ->orderBy('id')
            ->get()
            ->groupBy(fn (Assignment $a) => $this->code($a->event_id, $a->position_id))
            ->map(fn (Collection $items) => $items->pluck('user_id')->map(fn ($id) => (int) $id)->values()->all())
            ->all();
    }

    /**
     * Duties in other teams and izin of these people in this month, by
     * "user|day".
     *
     * @param  list<int>  $userIds
     * @return array{duties: array<string, list<string>>, leaves: array<string, string>}
     */
    private function elsewhere(Roster $roster, array $userIds): array
    {
        $first = Carbon::parse($roster->month->toDateString(), ScheduleSettings::timezone())->startOfMonth();
        $last = $first->copy()->endOfMonth();
        $duties = [];
        $leaves = [];

        $others = Assignment::query()
            ->with(['event.team', 'position'])
            ->whereIn('user_id', $userIds)
            ->where('status', AssignmentStatus::Assigned->value)
            ->whereHas('event', fn ($query) => $query->where('roster_id', '!=', $roster->id)->whereBetween('starts_at', [$first->copy()->utc(), $last->copy()->utc()]))
            ->get();

        foreach ($others as $other) {
            $duties["{$other->user_id}|{$other->event->local('starts_at')->toDateString()}"][] = "{$other->position->name} di tim {$other->event->team->name}";
        }

        $away = Leave::query()
            ->whereIn('user_id', $userIds)
            ->whereIn('status', [LeaveStatus::Approved->value, LeaveStatus::Pending->value])
            ->whereDate('starts_on', '<=', $last->toDateString())
            ->whereDate('ends_on', '>=', $first->toDateString())
            ->get();

        foreach ($away as $leave) {
            for ($day = $first->copy(); $day->lte($last); $day = $day->addDay()) {
                if ($day->toDateString() >= $leave->starts_on->toDateString() && $day->toDateString() <= $leave->ends_on->toDateString()) {
                    $key = "{$leave->user_id}|{$day->toDateString()}";
                    $approved = $leave->status === LeaveStatus::Approved;
                    $leaves[$key] = $approved || ($leaves[$key] ?? '') === 'Sedang izin pada tanggal ini'
                        ? 'Sedang izin pada tanggal ini'
                        : 'Mengajukan izin pada tanggal ini';
                }
            }
        }

        return ['duties' => $duties, 'leaves' => $leaves];
    }

    /**
     * The writer has no drop-down lists: add them (and the red mark for a
     * name used twice on one day) to the finished file.
     *
     * @param  string  $cells  cells that take a name
     * @param  array{0: string, 1: string, 2: int, 3: int}  $area
     */
    private function addPickers(string $path, string $cells, array $area, int $lastMember): void
    {
        [$start, $end, $first, $last] = $area;
        $double = htmlspecialchars("AND({$start}{$first}<>\"\",SUMPRODUCT((\${$start}\$4:\${$end}\$4={$start}\$4)*(\${$start}\${$first}:\${$end}\${$last}={$start}{$first}))>1)", ENT_XML1);

        $rules = '<conditionalFormatting sqref="'."{$start}{$first}:{$end}{$last}".'"><cfRule type="expression" dxfId="0" priority="1"><formula>'.$double.'</formula></cfRule></conditionalFormatting>'
            // A warning, not a stop: several names in one cell are fine too.
            .'<dataValidations count="1"><dataValidation type="list" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Nama tidak ada di daftar" error="Pilih nama anggota tim. Bila lebih dari satu, pisahkan dengan koma." sqref="'.$cells.'"><formula1>Anggota!$A$2:$A$'.$lastMember.'</formula1></dataValidation></dataValidations>';
        $look = '<dxfs count="1"><dxf><font><b/><color rgb="FFB42318"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFD5D0"/><bgColor rgb="FFFFD5D0"/></patternFill></fill></dxf></dxfs>';

        $zip = new \ZipArchive;
        $zip->open($path);
        $sheet = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        // The codes and kinds are for reading the file back and counting,
        // not for people.
        $sheet = (string) preg_replace('/<row r="([12])" /', '<row r="$1" hidden="1" ', $sheet, 2);
        $sheet = (string) preg_replace('/<col min="1" max="1" /', '<col min="1" max="1" hidden="1" ', $sheet, 1);
        $zip->addFromString('xl/worksheets/sheet1.xml', (string) preg_replace('#</sheetData>(<autoFilter[^>]*/>)?(<mergeCells.*?</mergeCells>)?#s', '$0'.addcslashes($rules, '\\$'), $sheet, 1));
        $styles = (string) $zip->getFromName('xl/styles.xml');
        $zip->addFromString('xl/styles.xml', str_contains($styles, '<dxfs')
            ? (string) preg_replace('#<dxfs[^>]*/>|<dxfs.*?</dxfs>#s', $look, $styles, 1)
            : str_replace('</styleSheet>', $look.'</styleSheet>', $styles));
        $zip->close();
    }

    private function column(int $index): string
    {
        return $index < 26 ? chr(65 + $index) : chr(64 + intdiv($index, 26)).chr(65 + $index % 26);
    }

    /**
     * @return Collection<int, EventPosition>
     */
    private function needs(Roster $roster)
    {
        return EventPosition::query()
            ->with(['position', 'event'])
            ->whereHas('event', fn ($query) => $query->where('roster_id', $roster->id))
            ->get()
            ->sortBy([fn (EventPosition $a, EventPosition $b) => $a->event->starts_at <=> $b->event->starts_at, fn ($a, $b) => $a->position->sort <=> $b->position->sort])
            ->values();
    }

    private function code(int $eventId, int $positionId): string
    {
        return "J{$eventId}-P{$positionId}";
    }

    /**
     * @return list<list<mixed>>
     */
    private function read(UploadedFile $file): array
    {
        $this->ensureSafeSize($file);

        try {
            $reader = new Reader;
            $reader->open($file->getRealPath());
            $rows = [];

            foreach ($reader->getSheetIterator() as $sheet) {
                foreach ($sheet->getRowIterator() as $row) {
                    $rows[] = $row->toArray();
                }

                break;
            }

            $reader->close();

            return $rows;
        } catch (Throwable) {
            throw ValidationException::withMessages(['file' => 'Berkas tidak bisa dibaca. Gunakan template .xlsx dari halaman ini.']);
        }
    }

    /**
     * An .xlsx is a zip. Before the reader opens it, refuse files whose
     * unpacked content is far larger than a roster needs: a crafted file
     * could otherwise use up the server's memory (openspout advisory).
     */
    private function ensureSafeSize(UploadedFile $file): void
    {
        if (! class_exists(\ZipArchive::class)) {
            return;
        }

        $zip = new \ZipArchive;

        if ($zip->open($file->getRealPath()) !== true) {
            throw ValidationException::withMessages(['file' => 'Berkas tidak bisa dibaca. Gunakan template .xlsx dari halaman ini.']);
        }

        $total = 0;
        $limit = (int) config('modules.schedules.upload_unpacked_max_kb', 20480) * 1024;
        $tooBig = function () use ($zip): never {
            $zip->close();

            throw ValidationException::withMessages(['file' => 'Isi berkas terlalu besar untuk jadwal satu bulan. Gunakan template .xlsx dari halaman ini.']);
        };

        // Count what actually unpacks, not the sizes the zip claims: those
        // can be forged to look small.
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stream = $zip->getStream((string) $zip->getNameIndex($i));

            if ($stream === false) {
                continue;
            }

            while (! feof($stream)) {
                $total += strlen((string) fread($stream, 65536));

                if ($total > $limit) {
                    fclose($stream);
                    $tooBig();
                }
            }

            fclose($stream);
        }

        $zip->close();
    }
}
