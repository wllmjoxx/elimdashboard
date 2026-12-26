<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\SwapStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Notifications\ScheduleNotification;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Request Switch Schedule between servants of the same team. Only someone
 * who is free that day can take over; their answer is enough (any position).
 * Ketua and Koordinator are told.
 */
class Swaps
{
    public function __construct(private readonly Conflicts $conflicts) {}

    /**
     * Warnings for the person who would take over: e.g. already serving
     * that day, which would put their name down twice.
     *
     * @return list<string>
     */
    public function warnings(Assignment $assignment, int $targetUserId, ?Assignment $targetAssignment = null): array
    {
        $warnings = $this->conflicts->for($targetUserId, $assignment->event, $targetAssignment?->id);

        if ($targetAssignment !== null) {
            foreach ($this->conflicts->for($assignment->user_id, $targetAssignment->event, $assignment->id) as $warning) {
                $warnings[] = "Untuk Anda: {$warning}";
            }
        }

        return $warnings;
    }

    /**
     * Teammates who can take over: not serving anywhere that day and not on
     * (or asking for) izin.
     *
     * @return Collection<int, array{userId: int, name: string}>
     */
    public function candidates(Assignment $assignment): Collection
    {
        $people = TeamPeople::active($assignment->event->team)->where('user_id', '!=', $assignment->user_id);
        $busy = $this->conflicts->busy($people->pluck('user_id')->all(), $assignment->event);

        return $people->reject(fn (TeamMember $member) => in_array($member->user_id, $busy, true))
            ->map(fn (TeamMember $member) => ['userId' => (int) $member->user_id, 'name' => (string) $member->user?->name])
            ->sortBy('name')
            ->values();
    }

    /**
     * Nobody may end up serving twice on one day because of a switch.
     */
    private function refuseDouble(Assignment $assignment, int $targetUserId, ?Assignment $targetAssignment): void
    {
        if ($this->conflicts->for($targetUserId, $assignment->event, $targetAssignment?->id) !== []) {
            throw ValidationException::withMessages(['target_user_id' => 'Rekan ini sudah bertugas atau izin di hari itu. Pilih rekan lain.']);
        }

        if ($targetAssignment !== null && $this->conflicts->for($assignment->user_id, $targetAssignment->event, $assignment->id) !== []) {
            throw ValidationException::withMessages(['target_assignment_id' => 'Anda sudah bertugas atau izin di hari tugas itu. Pilih tugas lain.']);
        }
    }

    public function request(Assignment $assignment, User $by, int $targetUserId, ?int $targetAssignmentId, ?string $message): Swap
    {
        $assignment->loadMissing('event.roster', 'event.team', 'position');

        if ($assignment->user_id !== $by->id || $assignment->status !== AssignmentStatus::Assigned) {
            abort(403, 'Ini bukan tugas Anda.');
        }

        if (! $assignment->event->roster->isPublished() || $assignment->event->starts_at->isPast()) {
            throw ValidationException::withMessages(['assignment' => 'Hanya tugas yang sudah terbit dan belum lewat yang bisa ditukar.']);
        }

        if ($targetUserId === $by->id) {
            throw ValidationException::withMessages(['target_user_id' => 'Pilih rekan lain.']);
        }

        $inTeam = $assignment->event->team->members()->where('user_id', $targetUserId)->where('status', TeamMemberStatus::Active->value)->exists();

        if (! $inTeam) {
            throw ValidationException::withMessages(['target_user_id' => 'Rekan ini bukan anggota aktif tim.']);
        }

        $targetAssignment = null;

        if ($targetAssignmentId !== null) {
            $targetAssignment = Assignment::query()->with('event')->whereKey($targetAssignmentId)
                ->where('user_id', $targetUserId)
                ->where('status', AssignmentStatus::Assigned->value)
                ->whereHas('event', fn ($query) => $query->where('team_id', $assignment->event->team_id)->where('starts_at', '>', now()))
                ->first();

            if ($targetAssignment === null) {
                throw ValidationException::withMessages(['target_assignment_id' => 'Tugas rekan tidak ditemukan.']);
            }
        }

        if (Swap::query()->where('assignment_id', $assignment->id)->where('status', SwapStatus::Pending->value)->exists()) {
            throw ValidationException::withMessages(['assignment' => 'Masih ada permintaan tukar yang menunggu jawaban untuk tugas ini.']);
        }

        $this->refuseDouble($assignment, $targetUserId, $targetAssignment);

        $swap = new Swap(['assignment_id' => $assignment->id, 'target_user_id' => $targetUserId, 'target_assignment_id' => $targetAssignment?->id, 'message' => $message]);
        $swap->team_id = $assignment->event->team_id;
        $swap->requester_id = $by->id;
        $swap->save();

        AuditLog::record('schedules.swap.requested', $swap);

        $what = $this->describe($assignment);
        $offer = $targetAssignment ? ' Sebagai gantinya, '.$by->name.' mengambil tugas Anda: '.$this->describe($targetAssignment).'.' : '';

        User::query()->find($targetUserId)?->notify(new ScheduleNotification(
            "Request Switch Schedule dari {$by->name}",
            "{$by->name} meminta Anda menggantikan tugas {$what}.{$offer}".($message ? " Pesan: {$message}" : ''),
            route('schedules.mine'),
            '/pelayan/jadwal',
            'Jawab permintaan',
        ));

        return $swap;
    }

    public function answer(Swap $swap, User $by, bool $accept): void
    {
        abort_unless($swap->target_user_id === $by->id, 403, 'Permintaan ini bukan untuk Anda.');

        if ($swap->status !== SwapStatus::Pending) {
            throw ValidationException::withMessages(['swap' => 'Permintaan ini sudah dijawab.']);
        }

        $assignment = $swap->assignment()->with('event.team', 'position')->firstOrFail();
        $target = $swap->targetAssignment()->with('event', 'position')->first();

        if ($accept && ($assignment->status !== AssignmentStatus::Assigned || $assignment->event->starts_at->isPast())) {
            throw ValidationException::withMessages(['swap' => 'Tugas ini sudah berubah atau sudah lewat.']);
        }

        // The day may have filled up since the request was sent.
        if ($accept) {
            $this->refuseDouble($assignment, $swap->target_user_id, $target?->status === AssignmentStatus::Assigned ? $target : null);
        }

        DB::transaction(function () use ($swap, $accept, $assignment, $target) {
            $swap->forceFill(['status' => $accept ? SwapStatus::Accepted : SwapStatus::Declined, 'responded_at' => now()])->save();

            if (! $accept) {
                return;
            }

            $this->handOver($assignment, $swap->target_user_id);

            if ($target !== null && $target->status === AssignmentStatus::Assigned) {
                $this->handOver($target, $swap->requester_id);
            }
        });

        AuditLog::record($accept ? 'schedules.swap.accepted' : 'schedules.swap.declined', $swap);

        $requester = $swap->requester;
        $what = $this->describe($assignment);

        $requester?->notify(new ScheduleNotification(
            $accept ? "{$by->name} menerima Request Switch Schedule" : "{$by->name} menolak Request Switch Schedule",
            $accept ? "Tugas {$what} sekarang dipegang {$by->name}." : "Tugas {$what} tetap milik Anda.",
            route('schedules.mine'),
        ));

        if ($accept) {
            Notification::send(TeamPeople::except(TeamPeople::leaders($assignment->event->team), $by), new ScheduleNotification(
                "Switch Schedule {$assignment->event->team->name}",
                "{$requester?->name} bertukar dengan {$by->name}: {$what}".($target ? ' ⇄ '.$this->describe($target) : '').'.',
                route('schedules.roster', ['team' => $assignment->event->team_id, 'bulan' => $assignment->event->local('starts_at')->format('Y-m')]),
                "/jadwal-tim/{$assignment->event->team_id}",
            ));
        }
    }

    public function cancel(Swap $swap, User $by): void
    {
        abort_unless($swap->requester_id === $by->id, 403);

        if ($swap->status !== SwapStatus::Pending) {
            throw ValidationException::withMessages(['swap' => 'Permintaan ini sudah dijawab.']);
        }

        $swap->forceFill(['status' => SwapStatus::Cancelled, 'responded_at' => now()])->save();

        User::query()->find($swap->target_user_id)?->notify(new ScheduleNotification(
            "{$by->name} membatalkan Request Switch Schedule",
            "Anda tidak perlu lagi menggantikan {$this->describe($swap->assignment)}.",
            route('schedules.mine'),
        ));
    }

    public function describe(Assignment $assignment): string
    {
        $event = $assignment->event;

        return "{$assignment->position->name}, {$event->name} {$event->local('starts_at')->translatedFormat('l j F, H.i')}";
    }

    private function handOver(Assignment $assignment, int $userId): void
    {
        $assignment->forceFill(['status' => AssignmentStatus::Swapped])->save();

        $assignment->event->assignments()->create([
            'position_id' => $assignment->position_id,
            'user_id' => $userId,
            'swapped_from_id' => $assignment->id,
        ]);
    }
}
