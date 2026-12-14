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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Tukar jadwal between servants of the same team. The other person's
 * answer is enough (any position); Ketua and Koordinator are told.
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

        $swap = new Swap(['assignment_id' => $assignment->id, 'target_user_id' => $targetUserId, 'target_assignment_id' => $targetAssignment?->id, 'message' => $message]);
        $swap->team_id = $assignment->event->team_id;
        $swap->requester_id = $by->id;
        $swap->save();

        AuditLog::record('schedules.swap.requested', $swap);

        $warnings = $this->warnings($assignment, $targetUserId, $targetAssignment);
        $what = $this->describe($assignment);
        $offer = $targetAssignment ? ' Sebagai gantinya, '.$by->name.' mengambil tugas Anda: '.$this->describe($targetAssignment).'.' : '';

        User::query()->find($targetUserId)?->notify(new ScheduleNotification(
            "Permintaan tukar jadwal dari {$by->name}",
            "{$by->name} meminta Anda menggantikan tugas {$what}.{$offer}".($warnings ? ' Perhatian: '.implode(' ', $warnings) : '').($message ? " Pesan: {$message}" : ''),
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
            $accept ? "{$by->name} menerima tukar jadwal" : "{$by->name} menolak tukar jadwal",
            $accept ? "Tugas {$what} sekarang dipegang {$by->name}." : "Tugas {$what} tetap milik Anda.",
            route('schedules.mine'),
        ));

        if ($accept) {
            $double = $this->conflicts->for($swap->target_user_id, $assignment->event);
            $note = count($double) > 1 ? ' Perhatian: '.$by->name.' bertugas lebih dari sekali di hari itu.' : '';

            Notification::send(TeamPeople::except(TeamPeople::leaders($assignment->event->team), $by), new ScheduleNotification(
                "Tukar jadwal {$assignment->event->team->name}",
                "{$requester?->name} bertukar dengan {$by->name}: {$what}".($target ? ' ⇄ '.$this->describe($target) : '').".{$note}",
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
