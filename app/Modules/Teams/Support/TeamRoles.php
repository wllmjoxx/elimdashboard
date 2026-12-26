<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Enums\TeamRoleStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;
use App\Modules\Teams\Notifications\TeamRoleReviewed;
use App\Modules\Teams\Notifications\TeamRoleSubmitted;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Custom roles: a Ketua (or anyone with the "roles" ability) proposes one,
 * a Koordinator approves it. Roles made by a Koordinator or above are
 * approved at once. A role never gives more than its maker may do.
 */
class TeamRoles
{
    public function __construct(private readonly TeamAccess $access) {}

    /**
     * @param  list<string>  $abilities
     */
    public function save(Team $team, ?TeamRole $role, string $name, ?string $description, array $abilities, User $by): TeamRole
    {
        $allowed = TeamAbility::values($this->access->abilities($by, $team));
        $requested = TeamAbility::values(TeamAbility::fromList($abilities));
        $extra = array_diff($requested, $allowed);

        if ($extra !== []) {
            throw ValidationException::withMessages(['abilities' => 'Akses lanjutan tidak boleh memberi izin yang tidak Anda miliki.']);
        }

        if ($requested === []) {
            throw ValidationException::withMessages(['abilities' => 'Pilih minimal satu akses.']);
        }

        $role ??= $team->roles()->make();
        $role->fill(['name' => $name, 'description' => $description, 'abilities' => $requested]);
        $role->created_by ??= $by->id;

        $approver = $this->access->canApproveRoles($by, $team);
        $role->forceFill([
            'status' => $approver ? TeamRoleStatus::Approved : TeamRoleStatus::Pending,
            'reviewed_by' => $approver ? $by->id : null,
            'reviewed_at' => $approver ? now() : null,
            'review_note' => null,
        ])->save();

        AuditLog::record('teams.role.saved', $role, ['abilities' => $requested, 'status' => $role->status->value]);

        if (! $approver) {
            $approvers = $this->approvers($team);
            Notification::send($approvers, new TeamRoleSubmitted($team, $role, $by->name));
            TeamOversight::tell($team, $team->church_id, $by, 'Pengajuan akses', "{$by->name} mengajukan akses lanjutan \"{$role->name}\" ({$this->labels($requested)}). Menunggu persetujuan Koordinator.", $approvers);
        } else {
            TeamOversight::tell($team, $team->church_id, $by, 'Akses diubah', "{$by->name} menyimpan akses lanjutan \"{$role->name}\" ({$this->labels($requested)}).");
        }

        $this->access->flush();

        return $role;
    }

    public function review(TeamRole $role, bool $approve, ?string $note, User $by): void
    {
        $role->forceFill([
            'status' => $approve ? TeamRoleStatus::Approved : TeamRoleStatus::Rejected,
            'reviewed_by' => $by->id,
            'reviewed_at' => now(),
            'review_note' => $note,
        ])->save();

        AuditLog::record('teams.role.reviewed', $role, ['status' => $role->status->value]);

        TeamOversight::tell($role->team, $role->team->church_id, $by, $approve ? 'Akses disetujui' : 'Akses ditolak', "{$by->name} ".($approve ? 'menyetujui' : 'menolak')." akses lanjutan \"{$role->name}\".".(filled($note) ? " Catatan: {$note}" : ''));

        $creator = $role->creator()->first();

        if ($creator !== null && $creator->id !== $by->id) {
            $creator->notify(new TeamRoleReviewed($role->team, $role));
        }

        $this->access->flush();
    }

    /**
     * @param  list<string>  $abilities
     */
    private function labels(array $abilities): string
    {
        return implode(', ', array_map(fn (TeamAbility $ability) => $ability->label(), TeamAbility::fromList($abilities)));
    }

    /**
     * Koordinator of the team and the Kepala Bidang of its division.
     *
     * @return Collection<int, User>
     */
    public function approvers(Team $team): Collection
    {
        $users = TeamMember::query()
            ->with('user')
            ->where('team_id', $team->id)
            ->where('status', TeamMemberStatus::Active->value)
            ->where('level', TeamLevel::Coordinator->value)
            ->get()
            ->pluck('user');

        $head = $team->division?->head;

        return $users->push($head)->filter()->unique('id')->values();
    }
}
