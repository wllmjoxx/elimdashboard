<?php

namespace App\Modules\Attendance\Support;

use App\Models\User;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\ManualRequest;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Schedules\Support\TeamPeople;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Attendance asked for afterwards, by someone who was there but forgot to
 * check in. A leader decides; who was not there at all is refused.
 */
class ManualRequests
{
    /** May this duty still be asked for? Check-in has closed, not long ago. */
    public static function open(Assignment $assignment, string $status): bool
    {
        return $status === AttendanceRules::ABSENT
            && now()->lte(AttendanceRules::closesAt($assignment->event)->addDays((int) config('modules.attendance.request_days')));
    }

    public function request(Assignment $assignment, User $user, string $arrivedAt, string $reason): ManualRequest
    {
        $assignment->loadMissing('event.team', 'position');
        abort_unless($assignment->user_id === $user->id, 403, 'Ini bukan tugas Anda.');

        $checkin = Checkin::query()->where('assignment_id', $assignment->id)->first();

        if (! self::open($assignment, AttendanceRules::status($assignment, $checkin))) {
            throw ValidationException::withMessages(['assignment' => 'Tugas ini tidak bisa diajukan absen manual.']);
        }

        if (ManualRequest::query()->where('assignment_id', $assignment->id)->exists()) {
            throw ValidationException::withMessages(['assignment' => 'Absen manual untuk tugas ini sudah diajukan.']);
        }

        $event = $assignment->event;
        $arrived = Carbon::parse($event->local('starts_at')->toDateString().' '.$arrivedAt, ScheduleSettings::timezone())->utc();

        if ($arrived->gt(AttendanceRules::closesAt($event))) {
            throw ValidationException::withMessages(['arrived_at' => 'Jam tiba melewati waktu ibadah.']);
        }

        $request = ManualRequest::query()->create([
            'assignment_id' => $assignment->id,
            'user_id' => $user->id,
            'arrived_at' => $arrived,
            'reason' => $reason,
        ]);

        AuditLog::record('attendance.request.sent', $assignment);

        Notification::send(TeamPeople::except(TeamPeople::leaders($event->team), $user), new ScheduleNotification(
            "Absen manual: {$user->name}",
            "{$user->name} ({$assignment->position->name}, {$event->label()}) lupa absen, tiba pukul ".str_replace(':', '.', $arrivedAt).". Alasan: {$reason}",
            route('attendance.team', ['team' => $event->team_id, 'bulan' => $event->local('starts_at')->format('Y-m')]),
            "/kelola/absensi/{$event->team_id}",
            'Tinjau absen',
        ));

        return $request;
    }

    public function review(Assignment $assignment, User $by, bool $approve, ?string $note): void
    {
        $assignment->loadMissing('event', 'position');
        abort_if($assignment->user_id === $by->id, 403, 'Absen Anda sendiri ditinjau pengurus lain.');

        if (! $approve && blank($note)) {
            throw ValidationException::withMessages(['note' => 'Tuliskan alasan penolakan.']);
        }

        DB::transaction(function () use ($assignment, $by, $approve, $note): void {
            $request = ManualRequest::query()->where('assignment_id', $assignment->id)->lockForUpdate()->first();

            if ($request?->status !== ManualRequest::PENDING) {
                throw ValidationException::withMessages(['note' => 'Permintaan ini sudah diputuskan.']);
            }

            $this->decide($request, $by, $approve, $note);

            if ($approve) {
                Checkin::query()->firstOrCreate(['assignment_id' => $assignment->id], [
                    'user_id' => $assignment->user_id,
                    'checked_in_at' => $request->arrived_at,
                    'method' => 'manual',
                    'late_minutes' => self::late($assignment, $request),
                    'corrected_by' => $by->id,
                    'correction_note' => 'Lupa absen: '.mb_substr($request->reason, 0, 480),
                ]);
            }
        });

        AuditLog::record($approve ? 'attendance.request.approved' : 'attendance.request.rejected', $assignment, ['note' => $note]);

        $assignment->user?->notify(new ScheduleNotification(
            $approve ? 'Absen manual disetujui' : 'Absen manual ditolak',
            "Absen {$assignment->position->name}, {$assignment->event->label()} ".($approve ? 'disetujui' : 'ditolak')." oleh {$by->name}.".($note ? " Catatan: {$note}" : ''),
            route('attendance.mine'),
            '/pelayan/absen',
        ));
    }

    /** A leader corrected the attendance by hand: nothing left to decide. */
    public function settle(Assignment $assignment, User $by, bool $present, string $note): void
    {
        $request = ManualRequest::query()->where('assignment_id', $assignment->id)->where('status', ManualRequest::PENDING)->first();

        if ($request !== null) {
            $this->decide($request, $by, $present, $note);
        }
    }

    public static function late(Assignment $assignment, ManualRequest $request): int
    {
        return max(0, (int) ceil($assignment->event->arrive_by->diffInSeconds($request->arrived_at, false) / 60));
    }

    private function decide(ManualRequest $request, User $by, bool $approve, ?string $note): void
    {
        $request->forceFill([
            'status' => $approve ? ManualRequest::APPROVED : ManualRequest::REJECTED,
            'reviewed_by' => $by->id,
            'reviewed_at' => now(),
            'review_note' => $note,
        ])->save();
    }
}
