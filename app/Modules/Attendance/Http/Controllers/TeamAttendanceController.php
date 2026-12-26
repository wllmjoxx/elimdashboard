<?php

namespace App\Modules\Attendance\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Attendance\Support\AttendanceRules;
use App\Modules\Attendance\Support\AttendanceView;
use App\Modules\Attendance\Support\CheckIns;
use App\Modules\Attendance\Support\ManualRequests;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A team's attendance per month, corrections and reminder settings.
 */
class TeamAttendanceController extends Controller
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly AttendanceView $view,
        private readonly CheckIns $checkIns,
        private readonly ManualRequests $requests,
    ) {}

    public function index(Request $request, Team $team): Response
    {
        $this->authorizeTeam($request, $team);
        $month = $this->month($request);

        return Inertia::render('attendance/team', [
            'team' => ['id' => $team->id, 'name' => $team->name],
            'month' => $month->format('Y-m'),
            'label' => $month->locale('id')->translatedFormat('F Y'),
            'previous' => $month->copy()->subMonthNoOverflow()->format('Y-m'),
            'next' => $month->copy()->addMonthNoOverflow()->format('Y-m'),
            ...$this->view->team($team, $month),
            'reminders' => [
                'reminder_days' => (int) AttendanceRules::setting($team, 'reminder_days'),
                'reminder_time' => (string) AttendanceRules::setting($team, 'reminder_time'),
            ],
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function correct(Request $request, Team $team, Assignment $assignment): RedirectResponse
    {
        $this->correctFrom($request, $team, $assignment);

        return back()->with('status', 'Kehadiran dikoreksi.');
    }

    /** Decides on a "lupa absen". */
    public function review(Request $request, Team $team, Assignment $assignment): RedirectResponse
    {
        $this->authorizeTeam($request, $team);
        $assignment->loadMissing('event');
        abort_unless($assignment->event->team_id === $team->id, 404);

        $data = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'note' => ['nullable', 'string', 'max:500'],
        ], [], ['note' => 'catatan']);
        $approve = $data['decision'] === 'approve';

        $this->requests->review($assignment, $request->user(), $approve, $data['note'] ?? null);

        return back()->with('status', $approve ? 'Absen manual disetujui.' : 'Absen manual ditolak.');
    }

    public function reminders(Request $request, Team $team): RedirectResponse
    {
        $this->authorizeTeam($request, $team);
        $data = $request->validate([
            'reminder_days' => ['required', 'integer', 'between:0,14'],
            'reminder_time' => ['required', 'date_format:H:i'],
        ], [], ['reminder_days' => 'jumlah hari', 'reminder_time' => 'jam pengingat']);

        $settings = $team->settings ?? [];
        $settings['attendance'] = [...($settings['attendance'] ?? []), ...$data];
        $team->settings = $settings;
        $team->save();
        AuditLog::record('attendance.reminders.updated', $team, $data);

        return back()->with('status', 'Pengaturan pengingat tersimpan.');
    }

    public function correctFrom(Request $request, Team $team, Assignment $assignment): void
    {
        $this->authorizeTeam($request, $team);
        $assignment->loadMissing('event');
        abort_unless($assignment->event->team_id === $team->id, 404);

        $data = $request->validate([
            'present' => ['required', 'boolean'],
            'late_minutes' => ['nullable', 'integer', 'between:0,600'],
            'note' => ['required', 'string', 'max:500'],
        ], [], ['note' => 'alasan koreksi', 'late_minutes' => 'menit telat']);

        $this->checkIns->correct($assignment, $request->user(), $data['present'] ? (int) ($data['late_minutes'] ?? 0) : null, $data['note']);
    }

    public function authorizeTeam(Request $request, Team $team): void
    {
        abort_unless($this->access->can($request->user(), $team, TeamAbility::Attendance), 403, 'Anda tidak memiliki akses absensi tim ini.');
    }

    public function month(Request $request): CarbonInterface
    {
        $value = (string) $request->input('bulan', '');
        $tz = ScheduleSettings::timezone();

        return (preg_match('/^\d{4}-\d{2}$/', $value) ? Carbon::createFromFormat('Y-m-d', "{$value}-01", $tz) : now($tz))->startOfMonth();
    }
}
