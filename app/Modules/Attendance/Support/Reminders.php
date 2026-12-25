<?php

namespace App\Modules\Attendance\Support;

use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\Confirmation;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\ScheduleSettings;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;

/**
 * Reminders, run every few minutes:
 * - every day for the team's "reminder_days" before a duty, at its
 *   reminder time, until the servant presses "Konfirmasi hadir";
 * - when check-in opens, if not checked in yet.
 */
class Reminders
{
    public function run(): int
    {
        return $this->daily() + $this->opened();
    }

    public function daily(): int
    {
        $tz = ScheduleSettings::timezone();
        $now = now($tz);
        $sent = 0;

        $this->upcoming(now(), now()->addDays(8))
            ->each(function (Assignment $assignment) use ($now, $tz, &$sent) {
                $team = $assignment->event->team;
                $days = (int) AttendanceRules::setting($team, 'reminder_days');
                $start = $assignment->event->starts_at->copy()->setTimezone($tz);
                $daysLeft = (int) $now->copy()->startOfDay()->diffInDays($start->copy()->startOfDay());

                if ($daysLeft < 1 || $daysLeft > $days || $now->format('H:i') < (string) AttendanceRules::setting($team, 'reminder_time')) {
                    return;
                }

                if (Confirmation::query()->where('assignment_id', $assignment->id)->exists()) {
                    return;
                }

                if (! $this->once($assignment->id, 'day:'.$now->toDateString())) {
                    return;
                }

                $when = $daysLeft === 1 ? 'besok' : "{$daysLeft} hari lagi";
                $assignment->user?->notify(new ScheduleNotification(
                    "Pengingat: tugas {$assignment->position->name} {$when}",
                    "{$assignment->event->label()}, harus tiba pukul ".$assignment->event->local('arrive_by')->format('H.i').'. Tekan "Konfirmasi hadir" agar pengingat berhenti.',
                    $this->confirmLink($assignment),
                    '/pelayan/jadwal',
                    'Konfirmasi hadir',
                ));
                $sent++;
            });

        return $sent;
    }

    public function opened(): int
    {
        $sent = 0;

        $this->upcoming(now()->subHours(3), now()->addHours(3))
            ->each(function (Assignment $assignment) use (&$sent) {
                $event = $assignment->event;
                $now = now();

                if ($now->lt(AttendanceRules::opensAt($event)) || $now->gt($event->arrive_by)) {
                    return;
                }

                if (Checkin::query()->where('assignment_id', $assignment->id)->exists() || ! $this->once($assignment->id, 'open')) {
                    return;
                }

                $assignment->user?->notify(new ScheduleNotification(
                    'Absen sudah dibuka',
                    "{$assignment->position->name}, {$event->name}: harus tiba pukul ".$event->local('arrive_by')->format('H.i').'. Absen dari aplikasi saat sudah di gereja.',
                    route('attendance.mine'),
                    '/pelayan/absen',
                    'Absen sekarang',
                ));
                $sent++;
            });

        return $sent;
    }

    public function confirmLink(Assignment $assignment): string
    {
        return URL::temporarySignedRoute(
            'attendance.confirm.link',
            now()->addDays((int) config('modules.attendance.confirm_link_days')),
            ['assignment' => $assignment->id],
        );
    }

    /**
     * @return Collection<int, Assignment>
     */
    private function upcoming(CarbonInterface $from, CarbonInterface $to)
    {
        return Assignment::query()
            ->with(['event.team', 'position', 'user'])
            ->where('status', AssignmentStatus::Assigned->value)
            ->whereHas('event', fn ($query) => $query
                ->whereBetween('starts_at', [$from, $to])
                ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value)))
            ->get();
    }

    private function once(int $assignmentId, string $kind): bool
    {
        try {
            DB::table('attendance_reminders')->insert(['assignment_id' => $assignmentId, 'kind' => $kind, 'created_at' => now()]);

            return true;
        } catch (QueryException) {
            return false;
        }
    }
}
