<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Who is Gembala, Kepala Bidang, Koordinator, Ketua, Pengurus or Anggota,
 * and where: shown and filtered on the Jemaat page.
 */
class PeopleRoles
{
    public const HEAD = 'head';

    /** Filter: nobody of the above. */
    public const NONE = 'none';

    /**
     * @param  Collection<int, covariant User>  $users
     * @return array<int, list<array{role: string, label: string, target: int|null, where: string|null, canRemove: bool}>>
     */
    public function rows(Collection $users, User $by): array
    {
        $manages = $by->can('teams.manage');
        $super = $by->hasRole(Role::Superadmin->value);
        $gives = array_map(fn (Role $role) => $role->value, $this->gives($by));
        $locked = $super ? [] : $users->filter(fn (User $user) => $user->roles->contains('name', Role::Superadmin->value))->pluck('id')->all();
        $ids = $users->pluck('id')->all();
        $rows = array_fill_keys($ids, []);
        $add = function (int $userId, string $role, string $label, ?int $target, ?string $where, bool $canRemove = true) use (&$rows, $manages, $locked, $by): void {
            $rows[$userId][] = ['role' => $role, 'label' => $label, 'target' => $target, 'where' => $where, 'canRemove' => $canRemove && $manages && $userId !== $by->id && ! in_array($userId, $locked, true)];
        };

        foreach ($users as $user) {
            foreach (Role::cases() as $role) {
                if ($role !== Role::Member && $user->roles->contains('name', $role->value)) {
                    $add($user->id, $role->value, $role->label(), null, null, in_array($role->value, $gives, true));
                }
            }
        }

        foreach (TeamDivision::query()->whereIn('head_user_id', $ids)->orderBy('name')->get() as $division) {
            $add((int) $division->head_user_id, self::HEAD, 'Kepala Bidang', $division->id, $division->name);
        }

        $teams = $this->teams()->pluck('name', 'id');
        $members = TeamMember::query()
            ->whereIn('user_id', $ids)
            ->whereIn('team_id', $teams->keys())
            ->where('status', TeamMemberStatus::Active->value)
            ->get()
            ->sortByDesc(fn (TeamMember $member) => $member->level->rank());

        foreach ($members as $member) {
            $add((int) $member->user_id, $member->level->value, $member->level->label(), $member->team_id, $teams[$member->team_id]);
        }

        return $rows;
    }

    /**
     * @template TModel of User
     *
     * @param  Builder<TModel>  $query
     */
    public function filter(Builder $query, ?string $role, ?int $teamId): void
    {
        $serving = fn (?TeamLevel $level) => TeamMember::query()->select('user_id')
            ->whereNotNull('user_id')
            ->where('status', TeamMemberStatus::Active->value)
            ->whereIn('team_id', $this->teams()->modelKeys())
            ->when($teamId !== null, fn (Builder $q) => $q->where('team_id', $teamId))
            ->when($level !== null, fn (Builder $q) => $q->where('level', $level?->value));
        $heads = TeamDivision::query()->select('head_user_id')->whereNotNull('head_user_id');
        $level = TeamLevel::tryFrom((string) $role);

        if ($level !== null) {
            $query->whereIn('id', $serving($level));

            return;
        }

        if ($teamId !== null) {
            $query->whereIn('id', $serving(null));
        }

        match (true) {
            $role === self::HEAD => $query->whereIn('id', $heads),
            $role === self::NONE => $query->whereNotIn('id', $heads)->whereNotIn('id', $serving(null))
                ->whereDoesntHave('roles', fn (Builder $q) => $q->where('name', '!=', Role::Member->value)),
            $role !== null && Role::tryFrom($role) !== null => $query->whereHas('roles', fn (Builder $q) => $q->where('name', $role)),
            default => null,
        };
    }

    /**
     * Superadmin makes Admins, both make Gembala. Superadmins themselves are
     * made on the server.
     *
     * @return list<Role>
     */
    public function gives(User $by): array
    {
        return match (true) {
            $by->hasRole(Role::Superadmin->value) => [Role::Admin, Role::Pastor],
            $by->hasRole(Role::Admin->value) => [Role::Pastor],
            default => [],
        };
    }

    /** Nobody below a Superadmin changes what a Superadmin is. */
    public function canChange(User $by, User $target): bool
    {
        return $by->can('teams.manage')
            && ($by->hasRole(Role::Superadmin->value) || ! $target->hasRole(Role::Superadmin->value));
    }

    /**
     * Choices of the filter and of "Atur peran".
     *
     * @return array<string, mixed>
     */
    public function options(User $by): array
    {
        return [
            'canAssign' => $by->can('teams.manage'),
            // Roles for the whole branch this person may give.
            'gives' => array_map(fn (Role $role) => ['value' => $role->value, 'label' => $role->label()], $this->gives($by)),
            'teams' => $this->teams()->map(fn (Team $team) => ['id' => $team->id, 'name' => $team->name])->values(),
            'divisions' => TeamDivision::query()->with('head:id,name')->orderBy('name')->get()
                ->map(fn (TeamDivision $division) => ['id' => $division->id, 'name' => $division->name, 'head' => $division->head?->name]),
        ];
    }

    /**
     * @return \Illuminate\Database\Eloquent\Collection<int, Team>
     */
    private function teams(): \Illuminate\Database\Eloquent\Collection
    {
        return Team::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'church_id']);
    }
}
