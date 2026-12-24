<?php

namespace App\Modules\Schedules\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Support\RosterImage;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Schedules\Support\RosterSheet;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Schedules\Support\ScheduleView;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * A team's monthly schedule: services, positions, who serves, the Excel
 * template, and approval by Ketua and Koordinator.
 */
class RosterController extends Controller
{
    public function __construct(
        private readonly Rosters $rosters,
        private readonly ScheduleView $view,
        private readonly TeamAccess $access,
    ) {}

    public function show(Request $request, Team $team): Response
    {
        $roster = $this->roster($request, $team);
        abort_unless($this->view->canSee($request->user(), $team, $roster), 403, 'Jadwal bulan ini belum terbit.');

        return Inertia::render('schedules/roster', [
            'team' => ['id' => $team->id, 'name' => $team->name],
            'roster' => $this->view->roster($team, $roster, $request->user()),
            ...$this->view->setup($team, $this->view->canManage($request->user(), $team)),
            'warnings' => $request->session()->get('warnings', []),
            'preview' => $request->session()->get('preview'),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function settings(Request $request, Team $team): RedirectResponse
    {
        $this->manage($request, $team);

        $data = $request->validate([
            'publish_day' => ['required', 'integer', 'between:1,28'],
            'leave_deadline_days' => ['required', 'integer', 'between:0,60'],
            'sudden_leave_hours' => ['required', 'integer', 'between:0,168'],
            'arrive_minutes_before_service' => ['required', 'integer', 'between:0,300'],
            'arrive_minutes_before_rehearsal' => ['required', 'integer', 'between:0,300'],
            'services' => ['present', 'array', 'max:20'],
            'services.*.name' => ['required', 'string', 'max:80'],
            'services.*.weekday' => ['required', 'integer', 'between:0,6'],
            'services.*.time' => ['required', 'date_format:H:i'],
            // Master posts of each regular service: position id => people.
            'services.*.positions' => ['nullable', 'array', 'max:60'],
            'services.*.positions.*' => ['integer', 'between:0,20'],
        ], [], ['services.*.name' => 'nama ibadah', 'services.*.time' => 'jam ibadah']);

        $own = Position::query()->where('team_id', $team->id)->pluck('id')->map(fn ($id) => (string) $id)->all();

        foreach ($data['services'] as $i => $service) {
            if (! isset($service['positions'])) {
                continue;
            }

            // Only this team's positions; 0 means "not at this service".
            $data['services'][$i]['positions'] = collect($service['positions'])
                ->filter(fn ($needed, $id) => in_array((string) $id, $own, true))
                ->map(fn ($needed) => (int) $needed)
                ->all();
        }

        ScheduleSettings::save($team, $data);
        AuditLog::record('schedules.settings.updated', $team);

        return back()->with('status', 'Pengaturan jadwal tersimpan.');
    }

    public function storePosition(Request $request, Team $team): RedirectResponse
    {
        $this->manage($request, $team);
        $data = $this->validatePosition($request);

        $position = new Position($data);
        $position->team_id = $team->id;
        $position->save();

        return back()->with('status', "Posisi {$position->name} ditambahkan.");
    }

    public function updatePosition(Request $request, Team $team, Position $position): RedirectResponse
    {
        $this->manage($request, $team);
        abort_unless($position->team_id === $team->id, 404);
        $position->update($this->validatePosition($request));

        return back()->with('status', "Posisi {$position->name} diperbarui.");
    }

    public function destroyPosition(Request $request, Team $team, Position $position): RedirectResponse
    {
        $this->manage($request, $team);
        abort_unless($position->team_id === $team->id, 404);
        $position->delete();

        return back()->with('status', "Posisi {$position->name} dihapus.");
    }

    public function generate(Request $request, Team $team): RedirectResponse
    {
        $this->manage($request, $team);
        $count = $this->rosters->generate($this->roster($request, $team));

        return back()->with('status', $count > 0 ? "{$count} ibadah dibuat dari pengaturan ibadah rutin." : 'Tidak ada ibadah rutin di bulan ini. Atur di Pengaturan.');
    }

    public function storeEvent(Request $request, Team $team): RedirectResponse
    {
        $this->manage($request, $team);
        $roster = $this->roster($request, $team);
        [$name, $startsAt, $rehearsal, $arrive, $details] = $this->validateEvent($request, $team);

        if (! $startsAt->isSameMonth(Carbon::parse($roster->month->toDateString(), ScheduleSettings::timezone()))) {
            return back()->withErrors(['date' => 'Tanggal harus di bulan '.$roster->label().'.']);
        }

        $positions = $this->needsFrom($request, $team)
            ?? Position::query()->where('team_id', $team->id)->pluck('default_slots', 'id')->all();
        $event = $this->rosters->addEvent($roster, $name, $startsAt, $rehearsal, $arrive, $positions);
        $event->update($details);

        return back()->with('status', "{$name} ditambahkan.");
    }

    public function updateEvent(Request $request, Team $team, ScheduleEvent $event): RedirectResponse
    {
        $this->manageEvent($request, $team, $event);
        [$name, $startsAt, $rehearsal, $arrive, $details] = $this->validateEvent($request, $team);

        $event->update([
            ...$details,
            'name' => $name,
            'starts_at' => $startsAt->utc(),
            'rehearsal_at' => $rehearsal?->utc(),
            'arrive_by' => ($arrive ?? ScheduleSettings::arriveBy($team, $startsAt, $rehearsal))->utc(),
        ]);

        foreach ($this->needsFrom($request, $team) ?? [] as $positionId => $needed) {
            $this->rosters->setNeed($event, Position::query()->findOrFail($positionId), $needed);
        }

        return back()->with('status', "{$name} diperbarui.");
    }

    public function destroyEvent(Request $request, Team $team, ScheduleEvent $event): RedirectResponse
    {
        $this->manageEvent($request, $team, $event);
        $event->delete();

        return back()->with('status', "{$event->name} dihapus.");
    }

    /**
     * Optional "needs" sent with the service form: how many people each of
     * the team's positions takes at this service (0 = not used).
     *
     * @return array<int, int>|null
     */
    private function needsFrom(Request $request, Team $team): ?array
    {
        if (! $request->has('needs')) {
            return null;
        }

        $data = $request->validate([
            'needs' => ['array', 'max:100'],
            'needs.*.position_id' => ['required', 'integer'],
            'needs.*.needed' => ['required', 'integer', 'between:0,50'],
        ]);
        $ids = Position::query()->where('team_id', $team->id)->pluck('id')->all();

        return collect($data['needs'])
            ->filter(fn (array $need) => in_array((int) $need['position_id'], $ids, true))
            ->mapWithKeys(fn (array $need) => [(int) $need['position_id'] => (int) $need['needed']])
            ->all();
    }

    public function need(Request $request, Team $team, ScheduleEvent $event): RedirectResponse
    {
        $this->manageEvent($request, $team, $event);
        $data = $request->validate(['position_id' => ['required', 'integer'], 'needed' => ['required', 'integer', 'between:0,50']]);
        $position = Position::query()->where('team_id', $team->id)->findOrFail($data['position_id']);

        $this->rosters->setNeed($event, $position, (int) $data['needed']);

        return back();
    }

    public function assign(Request $request, Team $team, ScheduleEvent $event): RedirectResponse
    {
        $this->manageEvent($request, $team, $event);
        $data = $request->validate(['position_id' => ['required', 'integer'], 'user_ids' => ['present', 'array'], 'user_ids.*' => ['integer']]);
        $position = Position::query()->where('team_id', $team->id)->findOrFail($data['position_id']);

        $warnings = $this->rosters->assign($event, $position, $data['user_ids'], $request->user());

        return back()->with('warnings', $warnings);
    }

    public function template(Request $request, Team $team, RosterSheet $sheet): BinaryFileResponse
    {
        $this->manage($request, $team);
        $roster = $this->roster($request, $team);

        return response()
            ->download($sheet->template($roster), 'jadwal-'.$team->slug.'-'.$roster->month->format('Y-m').'.xlsx')
            ->deleteFileAfterSend();
    }

    /**
     * The month as a JPG to share in the team's group; anyone who may see
     * the month may download it.
     */
    public function image(Request $request, Team $team, RosterImage $image): \Illuminate\Http\Response
    {
        $roster = $this->roster($request, $team);
        abort_unless($this->view->canSee($request->user(), $team, $roster), 403, 'Jadwal bulan ini belum terbit.');
        abort_unless($roster->exists, 404);

        $name = 'jadwal-'.$team->slug.'-'.$roster->month->format('Y-m').'.jpg';

        return response($image->render($roster->setRelation('team', $team)), 200, [
            'Content-Type' => 'image/jpeg',
            'Content-Disposition' => 'inline; filename="'.$name.'"',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function import(Request $request, Team $team, RosterSheet $sheet): RedirectResponse
    {
        $this->manage($request, $team);
        $request->validate(['file' => ['required', 'file', 'mimes:xlsx', 'max:'.(int) config('modules.schedules.upload_max_kb')]], [], ['file' => 'berkas']);

        return back()->with('preview', $sheet->preview($this->roster($request, $team), $request->file('file')));
    }

    /**
     * The preview dialog after the admin edited names in it.
     */
    public function recheckImport(Request $request, Team $team, RosterSheet $sheet): RedirectResponse
    {
        $this->manage($request, $team);
        $data = $request->validate([
            'rows' => ['required', 'array', 'max:500'],
            'rows.*.line' => ['required', 'integer', 'min:1'],
            'rows.*.code' => ['required', 'string', 'max:40'],
            'rows.*.emails' => ['present', 'array', 'max:20'],
            'rows.*.emails.*' => ['nullable', 'string', 'max:255'],
        ]);

        return back()->with('preview', $sheet->recheck($this->roster($request, $team), array_values($data['rows'])));
    }

    public function confirmImport(Request $request, Team $team, RosterSheet $sheet): RedirectResponse
    {
        $this->manage($request, $team);
        $token = $request->validate(['token' => ['required', 'string']])['token'];
        $count = $sheet->apply($this->roster($request, $team), $token, $request->user());

        return back()->with('status', "Petugas dari Excel tersimpan ({$count} baris).");
    }

    public function submit(Request $request, Team $team): RedirectResponse
    {
        $this->manage($request, $team);
        $roster = $this->roster($request, $team);
        $this->rosters->submit($roster, $request->user());

        return back()->with('status', $roster->isPublished()
            ? 'Jadwal disetujui dan terbit.'
            : 'Jadwal dikirim untuk disetujui Ketua dan Koordinator.');
    }

    public function approve(Request $request, Team $team): RedirectResponse
    {
        $roster = $this->roster($request, $team);
        $this->rosters->approve($roster, $request->user());

        return back()->with('status', $roster->isPublished() ? 'Jadwal disetujui dan terbit. Semua petugas sudah diberi tahu.' : 'Persetujuan Anda tercatat. Menunggu penyetuju berikutnya.');
    }

    public function reject(Request $request, Team $team): RedirectResponse
    {
        $note = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'catatan'])['note'];
        $this->rosters->reject($this->roster($request, $team), $request->user(), $note);

        return back()->with('status', 'Jadwal dikembalikan untuk diperbaiki.');
    }

    private function roster(Request $request, Team $team): Roster
    {
        abort_unless($this->access->canView($request->user(), $team), 403);

        $value = (string) $request->input('bulan', '');
        $tz = ScheduleSettings::timezone();
        $month = preg_match('/^\d{4}-\d{2}$/', $value) ? Carbon::createFromFormat('Y-m-d', "{$value}-01", $tz) : now($tz)->addMonthNoOverflow();

        $month = $month->startOfMonth();

        // Only schedule makers create a month; others just look.
        $roster = $this->view->canManage($request->user(), $team)
            ? $this->rosters->forMonth($team, $month, $request->user())
            : Rosters::find($team, $month);

        return $roster->setRelation('team', $team);
    }

    private function manage(Request $request, Team $team): void
    {
        abort_unless($this->view->canManage($request->user(), $team), 403, 'Anda tidak memiliki akses mengatur jadwal.');
    }

    private function manageEvent(Request $request, Team $team, ScheduleEvent $event): void
    {
        $this->manage($request, $team);
        abort_unless($event->team_id === $team->id, 404);
        $this->rosters->ensureEditable($event->roster);
    }

    /**
     * @return array<string, mixed>
     */
    private function validatePosition(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'default_slots' => ['required', 'integer', 'between:1,50'],
            'sort' => ['nullable', 'integer', 'between:0,999'],
        ], [], ['name' => 'nama posisi', 'default_slots' => 'jumlah orang']) + ['sort' => 0];
    }

    /**
     * @return array{0: string, 1: CarbonInterface, 2: CarbonInterface|null, 3: CarbonInterface|null}
     */
    private function validateEvent(Request $request, Team $team): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'date' => ['required', 'date_format:Y-m-d'],
            'starts_at' => ['required', 'date_format:H:i'],
            'rehearsal_at' => ['nullable', 'date_format:H:i'],
            'arrive_by' => ['nullable', 'date_format:H:i'],
            'notes' => ['nullable', 'string', 'max:500'],
            'venue' => ['nullable', 'string', 'max:120'],
            'rehearsal_notes' => ['nullable', 'string', 'max:1000'],
            'songs' => ['nullable', 'string', 'max:2000'],
        ], [], ['name' => 'nama ibadah', 'date' => 'tanggal', 'starts_at' => 'jam mulai', 'rehearsal_at' => 'jam latihan', 'arrive_by' => 'harus tiba', 'venue' => 'tempat', 'rehearsal_notes' => 'jadwal latihan', 'songs' => 'daftar lagu']);

        $tz = ScheduleSettings::timezone();
        $at = fn (?string $time) => $time ? Carbon::parse("{$data['date']} {$time}", $tz) : null;

        $details = [
            'notes' => $data['notes'] ?? null,
            'venue' => $data['venue'] ?? null,
            'rehearsal_notes' => $data['rehearsal_notes'] ?? null,
            'songs' => $data['songs'] ?? null,
        ];

        return [$data['name'], $at($data['starts_at']), $at($data['rehearsal_at'] ?? null), $at($data['arrive_by'] ?? null), $details];
    }
}
