<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Support\Collection;

/**
 * Who may do what inside a team.
 *
 * Kepala Bidang -> Koordinator -> Ketua Tim -> Pengurus -> Anggota.
 * Admin (permission teams.manage) and the Kepala Bidang of the team's
 * division act like a Koordinator and more. Results are cached on the
 * current request only, so a change is visible on the next request.
 */
class TeamAccess
{
    public const RANK_ADMIN = 100;

    public const RANK_DIVISION_HEAD = 50;

    /**
     * The person's active rows in active teams of the current branch, with
     * invitations sent to their email linked first.
     *
     * @return Collection<int, TeamMember>
     */
    public function memberships(User $user): Collection
    {
        return $this->remember("memberships.{$user->id}", function () use ($user) {
            $this->linkInvitations($user);

            return TeamMember::query()
                ->with(['team.division', 'role'])
                ->where('user_id', $user->id)
                ->where('status', TeamMemberStatus::Active->value)
                ->whereHas('team', fn ($query) => $query->where('is_active', true))
                ->get();
        });
    }

    public function membership(User $user, Team $team): ?TeamMember
    {
        return $this->memberships($user)->firstWhere('team_id', $team->id);
    }

    /**
     * Divisions this person heads.
     *
     * @return Collection<int, TeamDivision>
     */
    public function headedDivisions(User $user): Collection
    {
        return $this->remember("divisions.{$user->id}", fn () => TeamDivision::query()->where('head_user_id', $user->id)->get());
    }

    public function isAdmin(User $user): bool
    {
        return $user->can('teams.manage');
    }

    public function rank(User $user, Team $team): int
    {
        if ($this->isAdmin($user)) {
            return self::RANK_ADMIN;
        }

        if ($team->division_id !== null && $this->headedDivisions($user)->contains('id', $team->division_id)) {
            return self::RANK_DIVISION_HEAD;
        }

        return $this->membership($user, $team)?->level->rank() ?? 0;
    }

    /**
     * How the person is shown in this team: "Ketua Tim", "Kepala Bidang", ...
     */
    public function positionLabel(User $user, Team $team): ?string
    {
        $membership = $this->membership($user, $team);

        if ($membership !== null) {
            return $membership->level->label().($membership->role?->isApproved() ? ' · '.$membership->role->name : '');
        }

        return match (true) {
            $this->rank($user, $team) === self::RANK_DIVISION_HEAD => 'Kepala Bidang',
            $this->isAdmin($user) => 'Admin',
            default => null,
        };
    }

    /**
     * @return list<TeamAbility>
     */
    public function abilities(User $user, Team $team): array
    {
        $rank = $this->rank($user, $team);

        if ($rank >= TeamLevel::Leader->rank()) {
            return TeamAbility::cases();
        }

        $membership = $this->membership($user, $team);

        if ($membership === null) {
            return [];
        }

        $abilities = $membership->level === TeamLevel::Officer ? $team->officerAbilities() : [];

        if ($membership->role?->isApproved()) {
            $abilities = [...$abilities, ...$membership->role->abilityList()];
        }

        return TeamAbility::fromList(TeamAbility::values($abilities));
    }

    public function can(User $user, Team $team, TeamAbility $ability): bool
    {
        return in_array($ability, $this->abilities($user, $team), true);
    }

    public function canView(User $user, Team $team): bool
    {
        return $this->rank($user, $team) > 0;
    }

    /**
     * Custom roles are approved by a Koordinator (or someone above).
     */
    public function canApproveRoles(User $user, Team $team): bool
    {
        return $this->rank($user, $team) >= TeamLevel::Coordinator->rank();
    }

    /**
     * Only the Ketua and above decide what Pengurus may do.
     */
    public function canSetOfficerAccess(User $user, Team $team): bool
    {
        return $this->rank($user, $team) >= TeamLevel::Leader->rank();
    }

    /**
     * People place others only below themselves: a Ketua adds Pengurus and
     * Anggota, a Koordinator also Ketua, Admin and Kepala Bidang anyone.
     */
    public function canAssign(User $user, Team $team, TeamLevel $level): bool
    {
        $rank = $this->rank($user, $team);

        if ($rank >= self::RANK_DIVISION_HEAD) {
            return true;
        }

        if (! $this->can($user, $team, TeamAbility::Members)) {
            return false;
        }

        return $rank >= TeamLevel::Leader->rank()
            ? $level->rank() < $rank
            : $level === TeamLevel::Member;
    }

    /**
     * @return list<TeamLevel>
     */
    public function assignableLevels(User $user, Team $team): array
    {
        return array_values(array_filter(TeamLevel::cases(), fn (TeamLevel $level) => $this->canAssign($user, $team, $level)));
    }

    public function canManageMember(User $user, Team $team, TeamMember $member): bool
    {
        return $member->user_id !== $user->id
            && $this->canAssign($user, $team, $member->level)
            && (! in_array($member->user_id, $this->superadmins(), true) || $user->hasRole(Role::Superadmin->value));
    }

    /**
     * Only a Superadmin changes what a Superadmin is, in teams too.
     *
     * @return list<int>
     */
    private function superadmins(): array
    {
        return $this->remember('superadmins', fn () => User::query()
            ->whereHas('roles', fn ($role) => $role->where('name', Role::Superadmin->value))
            ->pluck('id'))->map(fn ($id) => (int) $id)->all();
    }

    /**
     * Teams the person sees under "Tim Saya": where they serve, and every
     * team of a division they head.
     *
     * @return Collection<int, Team>
     */
    public function teams(User $user): Collection
    {
        $teams = $this->memberships($user)->pluck('team');
        $divisions = $this->headedDivisions($user)->pluck('id');

        if ($divisions->isNotEmpty()) {
            $teams = $teams->merge(Team::query()->with('division')->whereIn('division_id', $divisions)->where('is_active', true)->get());
        }

        return $teams->unique('id')->sortBy('name')->values();
    }

    public function hasServiceAccess(User $user): bool
    {
        return $this->memberships($user)->isNotEmpty() || $this->headedDivisions($user)->isNotEmpty();
    }

    public function isStaff(User $user): bool
    {
        return $user->getRoleNames()->contains(fn (string $role) => $role !== Role::Member->value);
    }

    /**
     * Rows added by email before the account existed (or was approved)
     * become active once the account is active.
     */
    private function linkInvitations(User $user): void
    {
        $status = MemberStatus::tryFrom((string) $user->getAttribute('status')) ?? MemberStatus::Active;

        if ($status !== MemberStatus::Active) {
            return;
        }

        TeamMember::query()
            ->where('status', TeamMemberStatus::Invited->value)
            ->where(fn ($query) => $query
                ->where('user_id', $user->id)
                ->orWhere(fn ($query) => $query->whereNull('user_id')->where('email', mb_strtolower($user->email))))
            ->get()
            ->each(function (TeamMember $member) use ($user) {
                $member->forceFill([
                    'user_id' => $user->id,
                    'status' => TeamMemberStatus::Active,
                    'joined_at' => $member->joined_at ?? today(),
                ])->save();
            });
    }

    /**
     * @template T
     *
     * @param  \Closure(): T  $callback
     * @return T
     */
    private function remember(string $key, \Closure $callback): mixed
    {
        $attributes = request()->attributes;
        $key = "teams.access.{$key}";

        if (! $attributes->has($key)) {
            $attributes->set($key, $callback());
        }

        return $attributes->get($key);
    }

    /**
     * Forget cached answers after this request changed teams.
     */
    public function flush(): void
    {
        $attributes = request()->attributes;

        foreach (array_keys($attributes->all()) as $key) {
            if (str_starts_with((string) $key, 'teams.access.')) {
                $attributes->remove($key);
            }
        }
    }
}
