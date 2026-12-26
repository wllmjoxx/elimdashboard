<?php

namespace App\Modules\Teams\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Notifications\TeamAccessChanged;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;

/**
 * Superadmins, and the Gembala of the branch, always hear about changes of
 * level and access in any team or bidang.
 */
class TeamOversight
{
    /**
     * @param  Collection<int, User>|null  $told  people who already get their own message about this
     */
    public static function tell(?Team $team, ?int $churchId, User $by, string $title, string $text, ?Collection $told = null): void
    {
        $people = User::query()
            ->where(fn (Builder $any) => $any
                ->whereHas('roles', fn (Builder $role) => $role->where('name', Role::Superadmin->value))
                ->orWhere(fn (Builder $pastor) => $pastor
                    ->whereHas('roles', fn (Builder $role) => $role->where('name', Role::Pastor->value))
                    ->when($churchId !== null, fn (Builder $query) => $query->where('church_id', $churchId))))
            ->whereKeyNot($by->id)
            ->whereNotIn('id', $told?->pluck('id')->all() ?? [])
            ->get();

        Notification::send($people, new TeamAccessChanged($team, $team === null ? $title : "{$title}: {$team->name}", $text));
    }
}
