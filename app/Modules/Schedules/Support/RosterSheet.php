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
use OpenSpout\Common\Entity\Cell\NumericCell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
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
    private const FIXED = ['Kode', 'Tanggal', 'Ibadah', 'Jenis', 'Jam', 'Harus tiba', 'Posisi', 'Butuh', 'Cek'];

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

        $width = max(1, (int) $needs->max('needed'));
        $last = $needs->count() + 1;
        $from = count(self::FIXED);
        [$start, $end] = [$this->column($from), $this->column($from + $width - 1)];
        $path = tempnam(sys_get_temp_dir(), 'jadwal').'.xlsx';

        $writer = new Writer;
        $writer->openToFile($path);
        $sheet = $writer->getCurrentSheet();
        $sheet->setName('Jadwal');
        $sheet->setSheetView(new SheetView(freezeRow: 2));

        foreach ([1 => 10, 2 => 17, 3 => 22, 4 => 14, 5 => 8, 6 => 11, 7 => 20, 8 => 7, 9 => 18] as $column => $size) {
            $sheet->setColumnWidth($size, $column);
        }

        $sheet->setColumnWidthForRange(24, $from + 1, $from + $width);

        // Explicit colours: Excel's dark mode paints cells without a fill
        // black, which hid the (black) text of the downloaded template.
        $style = fn (string $fill) => (new Style)->withFontColor(Color::BLACK)->withBackgroundColor($fill);
        $head = $style('FFE7CC')->withFontBold(true);
        $plain = $style(Color::WHITE);
        $fill = $style('FFF7EE');
        $shut = $style('E5E5EA');

        // Text cells on purpose: a name like "=1+1" must never be a formula.
        $writer->addRow(new Row(array_map(
            fn (string $text) => new StringCell($text, $head),
            [...self::FIXED, ...array_map(fn (int $i) => "Petugas {$i}", range(1, $width))],
        )));

        $assigned = $this->assigned($roster);
        $regular = $this->stats->regularNames($roster->team);

        foreach ($needs as $index => $need) {
            $event = $need->event;
            $row = $index + 2;
            $names = array_values(array_map(fn (int $id) => $labels[$id] ?? '', $assigned[$this->code($need->event_id, $need->position_id)] ?? []));
            $cells = [
                new StringCell($this->code($event->id, $need->position_id), $plain),
                new StringCell($event->local('starts_at')->translatedFormat('D, j M Y'), $plain),
                new StringCell($event->name, $plain),
                new StringCell($this->stats->isRegular($event, $regular) ? 'Ibadah Raya' : 'Komisi', $plain),
                new StringCell($event->local('starts_at')->format('H.i'), $plain),
                new StringCell($event->local('arrive_by')->format('H.i'), $plain),
                new StringCell($need->position->name, $plain),
                new NumericCell($need->needed, $plain),
                // Says at once when a name is used twice on one day.
                new FormulaCell(
                    "=IF(SUMPRODUCT((\$B\$2:\$B\${$last}=\$B{$row})*(\${$start}\$2:\${$end}\${$last}<>\"\")*(COUNTIF(\${$start}{$row}:\${$end}{$row},\${$start}\$2:\${$end}\${$last})>0))>COUNTA(\${$start}{$row}:\${$end}{$row}),\"Jadwal bentrok\","
                    ."IF(COUNTA(\${$start}{$row}:\${$end}{$row})<\$H{$row},\"Kurang \"&(\$H{$row}-COUNTA(\${$start}{$row}:\${$end}{$row}))&\" orang\",\"Lengkap\"))",
                    null,
                    $plain,
                ),
            ];

            for ($i = 0; $i < $width; $i++) {
                $style = $i < $need->needed ? $fill : $shut;
                $cells[] = ($names[$i] ?? '') !== '' ? new StringCell($names[$i], $style) : new EmptyCell(null, $style);
            }

            $writer->addRow(new Row($cells));
        }

        $writer->addNewSheetAndMakeItCurrent()->setName('Anggota');
        $writer->getCurrentSheet()->setColumnWidth(32, 1);
        $writer->getCurrentSheet()->setColumnWidthForRange(14, 2, 3);
        $writer->addRow(new Row(array_map(fn (string $text) => new StringCell($text, $head), ['Nama anggota', 'Ibadah Raya', 'Komisi'])));

        // Counts along while the schedule is being filled in.
        foreach (array_values($labels) as $index => $label) {
            $count = fn (string $kind) => new FormulaCell(
                '=SUMPRODUCT((Jadwal!$'.$start.'$2:$'.$end.'$'.$last.'=$A'.($index + 2).')*(Jadwal!$D$2:$D$'.$last.'="'.$kind.'"))',
                null,
                $plain,
            );
            $writer->addRow(new Row([new StringCell($label, $plain), $count('Ibadah Raya'), $count('Komisi')]));
        }

        // Opens on the schedule, not on the list of names.
        $writer->setCurrentSheet($sheet);
        $writer->close();
        $this->addPickers($path, $needs, $start, $end, $from, count($labels) + 1);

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

            $draft[$code] = $this->clean(array_slice($cells, $from === false ? count(self::FIXED) : (int) $from));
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
     * @param  Collection<int, EventPosition>  $needs
     */
    private function addPickers(string $path, Collection $needs, string $start, string $end, int $from, int $lastMember): void
    {
        $last = $needs->count() + 1;
        // Only the cells a post really has take a name.
        $ranges = $needs->map(fn (EventPosition $need, int $i) => $start.($i + 2).($need->needed > 1 ? ':'.$this->column($from + $need->needed - 1).($i + 2) : ''))->implode(' ');
        $double = htmlspecialchars("AND({$start}2<>\"\",SUMPRODUCT((\$B\$2:\$B\${$last}=\$B2)*(\${$start}\$2:\${$end}\${$last}={$start}2))>1)", ENT_XML1);

        $rules = '<conditionalFormatting sqref="'."{$start}2:{$end}{$last}".'"><cfRule type="expression" dxfId="0" priority="1"><formula>'.$double.'</formula></cfRule></conditionalFormatting>'
            .'<dataValidations count="1"><dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Nama tidak ada" error="Pilih nama dari daftar anggota tim." sqref="'.$ranges.'"><formula1>Anggota!$A$2:$A$'.$lastMember.'</formula1></dataValidation></dataValidations>';
        $look = '<dxfs count="1"><dxf><font><b/><color rgb="FFB42318"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFFD5D0"/><bgColor rgb="FFFFD5D0"/></patternFill></fill></dxf></dxfs>';

        $zip = new \ZipArchive;
        $zip->open($path);
        $sheet = (string) $zip->getFromName('xl/worksheets/sheet1.xml');
        // The row codes are for reading the file back, not for people.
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
