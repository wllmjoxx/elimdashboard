<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Izin. Sent before the team's deadline (H-x before the last day of the
 * month before) so the schedule can leave the person out; later ones are
 * marked "terlambat", and those on the day of a duty "mendadak".
 */
class Leaves
{
    public function request(Team $team, User $by, CarbonInterface $from, CarbonInterface $to, string $reason): Leave
    {
        abort_unless(
            $team->members()->where('user_id', $by->id)->where('status', TeamMemberStatus::Active->value)->exists(),
            403,
            'Anda bukan anggota aktif tim ini.',
        );

        if ($to->lt($from)) {
            throw ValidationException::withMessages(['ends_on' => 'Tanggal selesai tidak boleh sebelum tanggal mulai.']);
        }

        if ($from->diffInDays($to) > 92) {
            throw ValidationException::withMessages(['ends_on' => 'Izin paling lama 3 bulan sekali ajukan.']);
        }

        $tz = ScheduleSettings::timezone();
        $now = now($tz);

        if ($to->copy()->endOfDay()->lt($now)) {
            throw ValidationException::withMessages(['starts_on' => 'Tanggal izin sudah lewat.']);
        }

        // Before a month is out any day may be asked for, so its maker can
        // leave the person out; after that, only days they serve.
        if ($this->allPublished($team, $from, $to) && $this->duties($team, $by->id, $from, $to)->isEmpty()) {
            throw ValidationException::withMessages(['starts_on' => 'Jadwal bulan itu sudah terbit dan Anda tidak bertugas di tanggal itu.']);
        }

        $leave = new Leave(['starts_on' => $from->toDateString(), 'ends_on' => $to->toDateString(), 'reason' => $reason]);
        $leave->team_id = $team->id;
        $leave->user_id = $by->id;
        $leave->is_late = $now->gt(ScheduleSettings::leaveDeadline($team, $from->copy()->startOfMonth()));
        $leave->is_sudden = $this->duties($team, $by->id, $from, $to)
            ->contains(fn (Assignment $a) => $a->event->arrive_by->diffInHours($now, true) < (int) ScheduleSettings::get($team, 'sudden_leave_hours') || $a->event->arrive_by->lte($now));
        $leave->save();

        AuditLog::record('schedules.leave.requested', $leave);

        $tag = $leave->is_sudden ? ' (MENDADAK)' : ($leave->is_late ? ' (terlambat)' : '');
        Notification::send(TeamPeople::leaders($team), new ScheduleNotification(
            "Izin{$tag}: {$by->name}",
            "{$by->name} mengajukan izin {$this->range($leave)}. Alasan: {$reason}",
            route('schedules.leaves', $team),
            "/jadwal-tim/{$team->id}/izin",
            'Tinjau izin',
        ));

        return $leave;
    }

    public function review(Leave $leave, User $by, bool $approve, ?string $note): void
    {
        if ($leave->status !== LeaveStatus::Pending) {
            throw ValidationException::withMessages(['leave' => 'Izin ini sudah diputuskan.']);
        }

        if (! $approve && blank($note)) {
            throw ValidationException::withMessages(['note' => 'Tuliskan alasan penolakan.']);
        }

        $leave->forceFill([
            'status' => $approve ? LeaveStatus::Approved : LeaveStatus::Rejected,
            'reviewed_by' => $by->id,
            'reviewed_at' => now(),
            'review_note' => $note,
        ])->save();

        if ($approve) {
            Assignment::query()
                ->whereKey($this->duties($leave->team, $leave->user_id, $leave->starts_on, $leave->ends_on)->pluck('id'))
                ->update(['status' => AssignmentStatus::Excused->value]);
        }

        AuditLog::record($approve ? 'schedules.leave.approved' : 'schedules.leave.rejected', $leave);

        $leave->user?->notify(new ScheduleNotification(
            $approve ? 'Izin disetujui' : 'Izin ditolak',
            "Izin Anda {$this->range($leave)} ".($approve ? 'disetujui' : 'ditolak')." oleh {$by->name}.".($note ? " Catatan: {$note}" : ''),
            route('schedules.mine'),
        ));
    }

    public function cancel(Leave $leave, User $by): void
    {
        abort_unless($leave->user_id === $by->id, 403);

        if ($leave->status !== LeaveStatus::Pending) {
            throw ValidationException::withMessages(['leave' => 'Izin yang sudah diputuskan tidak bisa dibatalkan.']);
        }

        $leave->forceFill(['status' => LeaveStatus::Cancelled])->save();

        // They were asked to decide; now there is nothing left to do.
        $team = $leave->team;
        Notification::send(TeamPeople::except(TeamPeople::leaders($team), $by), new ScheduleNotification(
            "Izin dibatalkan: {$by->name}",
            "{$by->name} membatalkan pengajuan izin {$this->range($leave)}.",
            route('schedules.leaves', $team),
            "/jadwal-tim/{$team->id}/izin",
        ));
    }

    public function range(Leave $leave): string
    {
        $from = $leave->starts_on->locale('id')->translatedFormat('j F Y');

        return $leave->starts_on->isSameDay($leave->ends_on)
            ? $from
            : $from.' – '.$leave->ends_on->locale('id')->translatedFormat('j F Y');
    }

    /** Every month between two dates has a published schedule. */
    private function allPublished(Team $team, CarbonInterface $from, CarbonInterface $to): bool
    {
        $published = $this->publishedMonths($team, $from);

        for ($month = Carbon::parse($from->toDateString())->startOfMonth(); $month->lte($to); $month->addMonth()) {
            if (! in_array($month->format('Y-m'), $published, true)) {
                return false;
            }
        }

        return true;
    }

    /**
     * @return list<string> "2027-01", from this month on
     */
    public function publishedMonths(Team $team, CarbonInterface $from): array
    {
        return Roster::query()
            ->where('team_id', $team->id)
            ->where('status', RosterStatus::Published->value)
            ->whereDate('month', '>=', Carbon::parse($from->toDateString())->startOfMonth()->toDateString())
            ->orderBy('month')
            ->get()
            ->map(fn (Roster $roster) => $roster->month->format('Y-m'))
            ->values()
            ->all();
    }

    /**
     * The person's duties in the team between two dates (local days).
     *
     * @return Collection<int, Assignment>
     */
    private function duties(Team $team, int $userId, CarbonInterface $from, CarbonInterface $to): Collection
    {
        $tz = ScheduleSettings::timezone();

        return Assignment::query()
            ->with('event')
            ->where('user_id', $userId)
            ->where('status', AssignmentStatus::Assigned->value)
            ->whereHas('event', fn ($query) => $query
                ->where('team_id', $team->id)
                ->whereBetween('starts_at', [
                    Carbon::parse($from->toDateString(), $tz)->startOfDay()->utc(),
                    Carbon::parse($to->toDateString(), $tz)->endOfDay()->utc(),
                ]))
            ->get();
    }
}
