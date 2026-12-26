<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;
use App\Modules\Teams\Notifications\TeamInvitation;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

/**
 * Team changes shared by the web panel and the app. Each method checks the
 * caller's rights and returns the message to show.
 */
class TeamActions
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly TeamInvites $invites,
        private readonly TeamRoles $roles,
        private readonly TeamCandidates $candidates,
    ) {}

    public function authorize(bool $allowed): void
    {
        abort_unless($allowed, 403, 'Anda tidak memiliki akses untuk tindakan ini.');
    }

    public function requireAbility(User $user, Team $team, TeamAbility $ability): void
    {
        $this->authorize($this->access->can($user, $team, $ability));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function check(Team $team, User $user, mixed $emails): array
    {
        $this->requireAbility($user, $team, TeamAbility::Members);

        return $this->invites->check($team, $this->emails($emails));
    }

    /**
     * @return array<string, mixed>
     */
    public function candidates(Team $team, User $user, ?string $search): array
    {
        $this->requireAbility($user, $team, TeamAbility::Members);

        return $this->candidates->search($team, $user, (string) $search);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{message: string, results: list<array<string, mixed>>}
     */
    public function add(Team $team, User $user, array $data): array
    {
        $this->requireAbility($user, $team, TeamAbility::Members);

        $level = TeamLevel::tryFrom((string) ($data['level'] ?? '')) ?? TeamLevel::Member;
        $roleId = $this->roleId($team, $data['team_role_id'] ?? null);
        $chosen = $this->candidates->emails($team, $user, $data['user_ids'] ?? []);
        $typed = $data['emails'] ?? [];
        $results = $this->invites->add($team, $this->emails([...$chosen, ...(is_array($typed) ? $typed : $this->invites->parse((string) $typed))]), $level, $roleId, $user);

        $added = collect($results)->where('canAdd', true);
        $invited = $added->where('status', TeamInvites::UNREGISTERED)->count();
        $skipped = count($results) - $added->count();

        if ($added->isNotEmpty() && ($level !== TeamLevel::Member || $roleId !== null)) {
            TeamOversight::tell($team, $team->church_id, $user, 'Pengurus baru', "{$user->name} menambahkan {$added->pluck('email')->implode(', ')} sebagai {$level->label()}.");
        }

        $message = "{$added->count()} orang ditambahkan sebagai {$level->label()}.";
        $message .= $invited > 0 ? " {$invited} undangan pendaftaran dikirim." : '';
        $message .= $skipped > 0 ? " {$skipped} email dilewati." : '';

        return ['message' => $message, 'results' => $results];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function updateMember(Team $team, TeamMember $member, User $user, array $data): string
    {
        $level = TeamLevel::from($data['level']);
        $this->authorize($this->access->canManageMember($user, $team, $member) && $this->access->canAssign($user, $team, $level));

        $before = [$member->level, $member->team_role_id];
        $member->forceFill([
            'level' => $level,
            'team_role_id' => $this->roleId($team, $data['team_role_id'] ?? null),
            'joined_at' => $data['joined_at'] ?? $member->joined_at,
        ])->save();

        if ($before !== [$level, $member->team_role_id]) {
            $role = $member->team_role_id === null ? null : $team->roles()->find($member->team_role_id)?->name;
            TeamOversight::tell($team, $team->church_id, $user, 'Peran diubah', "{$user->name} mengubah peran ".($member->user?->name ?? $member->email)." dari {$before[0]->label()} menjadi {$level->label()}".($role !== null ? " dengan akses lanjutan \"{$role}\"" : '').'.');
        }

        AuditLog::record('teams.member.updated', $member, ['level' => $level->value, 'team_role_id' => $member->team_role_id]);
        $this->access->flush();

        return 'Data anggota diperbarui.';
    }

    public function resendInvite(Team $team, TeamMember $member, User $user): string
    {
        $this->requireAbility($user, $team, TeamAbility::Members);

        if ($member->status !== TeamMemberStatus::Invited || $member->user_id !== null) {
            throw ValidationException::withMessages(['member' => 'Orang ini sudah punya akun; undangan tidak perlu dikirim ulang.']);
        }

        if (! TeamInvites::canResend($member)) {
            $minutes = TeamInvites::resendIn($member);

            throw ValidationException::withMessages(['member' => "Undangan ke {$member->email} baru saja dikirim. Kirim ulang bisa lagi dalam {$minutes} menit."]);
        }

        Notification::route('mail', $member->email)->notify(new TeamInvitation($team, $user->name, $member));
        TeamInvites::markSent($member);
        AuditLog::record('teams.member.invite_resent', $member);

        return "Undangan dikirim ulang ke {$member->email}.";
    }

    public function removeMember(Team $team, TeamMember $member, User $user): string
    {
        $this->authorize($this->access->canManageMember($user, $team, $member));

        $member->forceFill(['status' => TeamMemberStatus::Left, 'left_at' => now()])->save();

        AuditLog::record('teams.member.removed', $member);
        $this->access->flush();

        return ($member->user?->name ?? $member->email).' dikeluarkan dari tim.';
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function saveRole(Team $team, ?TeamRole $role, User $user, array $data): string
    {
        $this->requireAbility($user, $team, TeamAbility::Roles);

        $role = $this->roles->save($team, $role, $data['name'], $data['description'] ?? null, $data['abilities'], $user);

        return $role->isApproved()
            ? "Akses lanjutan \"{$role->name}\" tersimpan dan aktif."
            : "Akses lanjutan \"{$role->name}\" dikirim ke Koordinator untuk disetujui.";
    }

    public function reviewRole(Team $team, TeamRole $role, User $user, bool $approve, ?string $note): string
    {
        $this->authorize($this->access->canApproveRoles($user, $team));

        if (! $approve && blank($note)) {
            throw ValidationException::withMessages(['note' => 'Tuliskan alasan penolakan.']);
        }

        $this->roles->review($role, $approve, $note, $user);

        return $approve ? "Akses lanjutan \"{$role->name}\" disetujui." : "Akses lanjutan \"{$role->name}\" ditolak.";
    }

    public function deleteRole(Team $team, TeamRole $role, User $user): string
    {
        $this->authorize($this->access->can($user, $team, TeamAbility::Roles) || $this->access->canApproveRoles($user, $team));

        AuditLog::record('teams.role.deleted', $role, ['name' => $role->name]);
        $role->delete();
        TeamOversight::tell($team, $team->church_id, $user, 'Akses dihapus', "{$user->name} menghapus akses lanjutan \"{$role->name}\".");
        $this->access->flush();

        return "Akses lanjutan \"{$role->name}\" dihapus.";
    }

    /**
     * @param  list<string>  $abilities
     */
    public function officerAccess(Team $team, User $user, array $abilities): string
    {
        $this->authorize($this->access->canSetOfficerAccess($user, $team));

        $team->settings = [...($team->settings ?? []), 'officer_abilities' => TeamAbility::values(TeamAbility::fromList($abilities))];
        $team->save();

        TeamOversight::tell($team, $team->church_id, $user, 'Akses Pengurus diubah', "{$user->name} mengubah akses Pengurus menjadi: ".(implode(', ', array_map(fn (TeamAbility $ability) => $ability->label(), TeamAbility::fromList($abilities))) ?: 'tidak ada').'.');
        AuditLog::record('teams.officer_access.updated', $team, ['abilities' => $team->settings['officer_abilities']]);
        $this->access->flush();

        return 'Akses Pengurus diperbarui.';
    }

    /**
     * @return list<string>
     */
    private function emails(mixed $input): array
    {
        $emails = $this->invites->parse(is_array($input) ? array_values(array_map('strval', $input)) : (string) $input);

        if ($emails === []) {
            throw ValidationException::withMessages(['emails' => 'Masukkan minimal satu email.']);
        }

        return $emails;
    }

    private function roleId(Team $team, mixed $id): ?int
    {
        if ($id === null || $id === '') {
            return null;
        }

        if (! $team->roles()->whereKey((int) $id)->exists()) {
            throw ValidationException::withMessages(['team_role_id' => 'Akses lanjutan tidak ditemukan di tim ini.']);
        }

        return (int) $id;
    }
}
