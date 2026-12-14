<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Enums\TeamRoleStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;

/**
 * The same team data for the web pages and the app.
 */
class TeamPresenter
{
    public function __construct(private readonly TeamAccess $access) {}

    /**
     * @return array<string, mixed>
     */
    public function summary(Team $team, User $user): array
    {
        $canApprove = $this->access->canApproveRoles($user, $team);

        return [
            'id' => $team->id,
            'slug' => $team->slug,
            'name' => $team->name,
            'description' => $team->description,
            'division' => $team->division?->name,
            'position' => $this->access->positionLabel($user, $team),
            'memberCount' => $team->currentMembers()->count(),
            'abilities' => TeamAbility::values($this->access->abilities($user, $team)),
            'pendingRoles' => $canApprove ? $team->roles()->where('status', TeamRoleStatus::Pending->value)->count() : 0,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function detail(Team $team, User $user): array
    {
        $team->loadMissing('division.head');
        $abilities = $this->access->abilities($user, $team);
        $canApprove = $this->access->canApproveRoles($user, $team);
        $canRoles = in_array(TeamAbility::Roles, $abilities, true);

        $members = $team->currentMembers()->with(['user', 'role'])->get()
            ->sortBy([
                fn (TeamMember $a, TeamMember $b) => $b->level->rank() <=> $a->level->rank(),
                fn (TeamMember $a, TeamMember $b) => strcasecmp($a->user->name ?? $a->email, $b->user->name ?? $b->email),
            ])
            ->values();

        $roles = $team->roles()->withCount('holders')->with('creator')->latest()->get();

        return [
            ...$this->summary($team, $user),
            'head' => $team->division?->head?->name,
            'members' => $members->map(fn (TeamMember $member) => $this->member($member, $user, $team)),
            'roles' => $roles
                ->filter(fn (TeamRole $role) => $canRoles || $canApprove || $role->isApproved())
                ->map(fn (TeamRole $role) => [
                    'id' => $role->id,
                    'name' => $role->name,
                    'description' => $role->description,
                    'abilities' => $role->abilities,
                    'abilityLabels' => array_map(fn (TeamAbility $ability) => $ability->label(), $role->abilityList()),
                    'status' => $role->status->value,
                    'statusLabel' => $role->status->label(),
                    'createdBy' => $role->creator?->name,
                    'reviewNote' => $role->review_note,
                    'holders' => $role->holders_count,
                    'canReview' => $canApprove && $role->status === TeamRoleStatus::Pending,
                    'canEdit' => $canRoles,
                ])->values(),
            'officerAbilities' => TeamAbility::values($team->officerAbilities()),
            'can' => [
                'members' => in_array(TeamAbility::Members, $abilities, true),
                'roles' => $canRoles,
                'approveRoles' => $canApprove,
                'officerAccess' => $this->access->canSetOfficerAccess($user, $team),
            ],
            'levels' => array_map(fn (TeamLevel $level) => ['value' => $level->value, 'label' => $level->label()], $this->access->assignableLevels($user, $team)),
            // A role can only hand out what its maker may do.
            'abilityOptions' => array_map(fn (TeamAbility $ability) => ['value' => $ability->value, 'label' => $ability->label()], $abilities),
            'allAbilities' => TeamAbility::options(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function member(TeamMember $member, User $user, Team $team): array
    {
        return [
            'id' => $member->id,
            'userId' => $member->user_id,
            'name' => $member->user?->name,
            'email' => $member->email,
            'phone' => $member->user?->phone,
            'level' => $member->level->value,
            'levelLabel' => $member->level->label(),
            'role' => $member->role ? ['id' => $member->role->id, 'name' => $member->role->name, 'approved' => $member->role->isApproved()] : null,
            'status' => $member->status->value,
            'statusLabel' => $member->status->label(),
            'joinedAt' => $member->joined_at?->toDateString(),
            'tenure' => $member->tenure(),
            'canManage' => $this->access->canManageMember($user, $team, $member),
            'canResend' => $member->status === TeamMemberStatus::Invited && $member->user_id === null && $this->access->can($user, $team, TeamAbility::Members),
            'resendIn' => $member->status === TeamMemberStatus::Invited ? TeamInvites::resendIn($member) : 0,
        ];
    }

    /**
     * The servant's own page: personal data and every team with how long
     * they have served.
     *
     * @return array<string, mixed>
     */
    public function servant(User $user): array
    {
        $member = Member::query()->with(['profile', 'church'])->findOrFail($user->id);
        $profile = $member->profile;
        $memberships = $this->access->memberships($user);
        $first = $memberships->pluck('joined_at')->filter()->sort()->first();

        return [
            'name' => $member->name,
            'email' => $member->email,
            'phone' => $member->phone,
            'church' => $member->church?->name,
            'nickname' => $profile?->nickname,
            'birthDate' => $profile?->birth_date?->toDateString(),
            'gender' => $profile?->gender?->label(),
            'address' => $profile?->address,
            'membership' => $profile?->membership_status?->label(),
            'baptized' => (bool) $profile?->baptized,
            'hasPhoto' => (bool) $profile?->photo,
            'servingSince' => $first?->toDateString(),
            'teams' => $memberships->map(fn (TeamMember $row) => [
                'id' => $row->team->id,
                'name' => $row->team->name,
                'division' => $row->team->division?->name,
                'level' => $row->level->label(),
                'role' => $row->role?->isApproved() ? $row->role->name : null,
                'joinedAt' => $row->joined_at?->toDateString(),
                'tenure' => $row->tenure(),
            ])->values(),
            'headOf' => $this->access->headedDivisions($user)->pluck('name')->values(),
        ];
    }

    /**
     * Home of the Pelayanan portal.
     *
     * @return array<string, mixed>
     */
    public function home(User $user): array
    {
        $teams = $this->access->teams($user)->map(fn (Team $team) => $this->summary($team, $user))->values();

        return [
            'teams' => $teams,
            'pendingRoles' => $teams->sum('pendingRoles'),
            'invited' => TeamMember::query()
                ->whereIn('team_id', $teams->filter(fn ($team) => in_array(TeamAbility::Members->value, $team['abilities'], true))->pluck('id'))
                ->where('status', TeamMemberStatus::Invited->value)
                ->count(),
        ];
    }
}
