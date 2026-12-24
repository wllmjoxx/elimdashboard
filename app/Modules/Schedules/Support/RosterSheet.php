<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\EventPosition;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Color;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Reader\XLSX\Reader;
use OpenSpout\Writer\XLSX\Writer;
use Throwable;

/**
 * The month's schedule as an Excel sheet: one row per service and
 * position, with as many email columns as people needed. Filled sheets are
 * read back into a preview before anything is saved.
 */
class RosterSheet
{
    private const FIXED = ['Kode', 'Tanggal', 'Ibadah', 'Jam', 'Harus tiba', 'Posisi', 'Butuh'];

    public function __construct(
        private readonly Rosters $rosters,
        private readonly Conflicts $conflicts,
    ) {}

    /**
     * Writes the template (with people already assigned) to a temp file.
     */
    public function template(Roster $roster): string
    {
        // A month nobody has set up yet would give a sheet with headers
        // only: fill it with the team's regular services first.
        if ($roster->exists && ! $roster->events()->exists()) {
            try {
                $this->rosters->generate($roster);
            } catch (ValidationException) {
                // Published or locked month: leave it as it is.
            }
        }

        $needs = $this->needs($roster);
        $width = max(1, (int) $needs->max('needed'));
        $path = tempnam(sys_get_temp_dir(), 'jadwal').'.xlsx';

        $writer = new Writer;
        $writer->openToFile($path);

        // Explicit colours: Excel's dark mode paints cells without a fill
        // black, which hid the (black) text of the downloaded template.
        $bold = (new Style)->withFontBold(true)->withFontColor(Color::BLACK)->withBackgroundColor('FFE7CC');
        $plain = (new Style)->withFontColor(Color::BLACK)->withBackgroundColor(Color::WHITE);
        $headers = [...self::FIXED];

        for ($i = 1; $i <= $width; $i++) {
            $headers[] = "Email {$i}";
        }

        $writer->addRow(Row::fromValuesWithStyle($headers, $bold));

        $assigned = Assignment::query()
            ->with('user:id,email')
            ->whereIn('event_id', $needs->pluck('event_id')->unique())
            ->where('status', AssignmentStatus::Assigned->value)
            ->get()
            ->groupBy(fn (Assignment $a) => "{$a->event_id}-{$a->position_id}");

        foreach ($needs as $need) {
            $event = $need->event;
            $emails = $assigned->get("{$event->id}-{$need->position_id}", collect())->pluck('user.email')->all();

            $writer->addRow(Row::fromValuesWithStyle([
                $this->code($event->id, $need->position_id),
                $event->local('starts_at')->format('Y-m-d'),
                $event->name,
                $event->local('starts_at')->format('H:i'),
                $event->local('arrive_by')->format('H:i'),
                $need->position->name,
                $need->needed,
                ...array_pad($emails, $width, ''),
            ], $plain));
        }

        if ($needs->isEmpty()) {
            $writer->addRow(Row::fromValuesWithStyle(['', 'Belum ada ibadah di bulan ini. Atur ibadah rutin tim di menu Susun jadwal, lalu unduh ulang template ini.'], $plain));
        }

        $writer->close();

        return $path;
    }

    /**
     * Reads a filled sheet. Returns the preview and a token to save it.
     *
     * @return array{token: string, rows: list<array<string, mixed>>, errors: int, warnings: int}
     */
    public function preview(Roster $roster, UploadedFile $file): array
    {
        $this->rosters->ensureEditable($roster);

        $lines = [];

        foreach ($this->read($file) as $index => $cells) {
            if ($index === 0 || trim((string) ($cells[0] ?? '')) === '') {
                continue;
            }

            $lines[] = [
                'line' => $index + 1,
                'code' => trim((string) $cells[0]),
                'emails' => array_slice($cells, count(self::FIXED)),
            ];
        }

        return $this->check($roster, $lines);
    }

    /**
     * Checks rows edited in the preview dialog (same rules as a file).
     *
     * @param  list<array{line: int, code: string, emails: list<mixed>}>  $lines
     * @return array{token: string, rows: list<array<string, mixed>>, errors: int, warnings: int}
     */
    public function recheck(Roster $roster, array $lines): array
    {
        $this->rosters->ensureEditable($roster);

        return $this->check($roster, $lines);
    }

    /**
     * @param  list<array{line: int, code: string, emails: list<mixed>}>  $lines
     * @return array{token: string, rows: list<array<string, mixed>>, errors: int, warnings: int}
     */
    private function check(Roster $roster, array $lines): array
    {

        $needs = $this->needs($roster)->keyBy(fn (EventPosition $need) => $this->code($need->event_id, $need->position_id));
        $members = TeamMember::query()
            ->with('user:id,name,email')
            ->where('team_id', $roster->team_id)
            ->where('status', '!=', TeamMemberStatus::Left->value)
            ->get()
            ->keyBy('email');

        $rows = [];
        $plan = [];
        $sameDay = [];

        foreach ($lines as $line) {
            $code = $line['code'];
            $need = $needs->get($code);
            $emails = array_values(array_unique(array_filter(array_map(
                fn ($value) => mb_strtolower(trim((string) $value)),
                $line['emails'],
            ))));

            $row = ['line' => $line['line'], 'code' => $code, 'event' => null, 'position' => null, 'needed' => $need?->needed, 'people' => [], 'errors' => [], 'warnings' => []];

            if ($need === null) {
                $row['errors'][] = 'Kode tidak dikenal. Unduh ulang template bulan ini.';
                $rows[] = $row;

                continue;
            }

            $row['event'] = $need->event->label();
            $row['position'] = $need->position->name;

            if (count($emails) > $need->needed) {
                $row['errors'][] = "Terlalu banyak orang: butuh {$need->needed}, terisi ".count($emails).'.';
            }

            $userIds = [];

            foreach ($emails as $email) {
                $member = $members->get($email);
                $person = ['email' => $email, 'name' => $member?->user?->name, 'status' => 'ok', 'message' => null];

                if ($member === null) {
                    $person['status'] = 'error';
                    $person['message'] = User::query()->where('email', $email)->exists()
                        ? 'Belum masuk daftar anggota tim. Tambahkan dulu di halaman tim.'
                        : 'Email belum terdaftar di sistem.';
                } elseif ($member->status !== TeamMemberStatus::Active || $member->user_id === null) {
                    $person['status'] = 'error';
                    $person['message'] = 'Masih diundang, akunnya belum aktif.';
                } else {
                    $day = $need->event->local('starts_at')->toDateString();
                    $key = "{$member->user_id}|{$day}";
                    $warnings = $this->conflicts->for($member->user_id, $need->event);
                    $warnings = array_filter($warnings, fn (string $w) => ! str_contains($w, $roster->team->name.')'));

                    if (isset($sameDay[$key])) {
                        $warnings[] = "Juga ditugaskan di baris {$sameDay[$key]} pada hari yang sama.";
                    }

                    $sameDay[$key] ??= $line['line'];

                    if ($warnings !== []) {
                        $person['status'] = 'warning';
                        $person['message'] = implode(' ', $warnings);
                    }

                    $userIds[] = $member->user_id;
                }

                $row['people'][] = $person;
            }

            foreach ($row['people'] as $person) {
                if ($person['status'] === 'error') {
                    $row['errors'][] = "{$person['email']}: {$person['message']}";
                } elseif ($person['status'] === 'warning') {
                    $row['warnings'][] = ($person['name'] ?? $person['email']).": {$person['message']}";
                }
            }

            $plan[$code] = ['event_id' => $need->event_id, 'position_id' => $need->position_id, 'user_ids' => array_values(array_unique($userIds))];
            $rows[] = $row;
        }

        if ($rows === []) {
            throw ValidationException::withMessages(['file' => 'Berkas tidak berisi baris jadwal.']);
        }

        $errors = array_sum(array_map(fn ($row) => count($row['errors']), $rows));
        $token = (string) Str::uuid();

        if ($errors === 0) {
            Cache::put($this->cacheKey($roster, $token), $plan, now()->addMinutes(30));
        }

        return [
            'token' => $errors === 0 ? $token : '',
            'rows' => $rows,
            'errors' => $errors,
            'warnings' => array_sum(array_map(fn ($row) => count($row['warnings']), $rows)),
        ];
    }

    /**
     * Saves a previewed sheet. Rows not in the sheet stay as they are.
     */
    public function apply(Roster $roster, string $token, User $by): int
    {
        $plan = Cache::pull($this->cacheKey($roster, $token));

        if (! is_array($plan)) {
            throw ValidationException::withMessages(['token' => 'Pratinjau sudah kedaluwarsa. Unggah ulang berkasnya.']);
        }

        $needs = $this->needs($roster)->keyBy(fn (EventPosition $need) => $this->code($need->event_id, $need->position_id));

        DB::transaction(function () use ($plan, $needs, $by) {
            foreach ($plan as $code => $item) {
                $need = $needs->get($code);

                if ($need !== null) {
                    $this->rosters->assign($need->event, $need->position, $item['user_ids'], $by);
                }
            }
        });

        return count($plan);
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

    private function cacheKey(Roster $roster, string $token): string
    {
        return "schedules.import.{$roster->id}.{$token}";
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
