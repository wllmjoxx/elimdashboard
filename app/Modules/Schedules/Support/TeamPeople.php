<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use Illuminate\Support\Collection;

/**
 * Who in a team gets which message.
 */
class TeamPeople
{
    /**
     * @return Collection<int, User>
     */
    public static function level(Team $team, TeamLevel $level): Collection
    {
        return TeamMember::query()
            ->with('user')
            ->where('team_id', $team->id)
            ->where('status', TeamMemberStatus::Active->value)
            ->where('level', $level->value)
            ->get()
            ->pluck('user')
            ->filter()
            ->values();
    }

    /**
     * Ketua and Koordinator of the team, plus the Kepala Bidang.
     *
     * @return Collection<int, User>
     */
    public static function leaders(Team $team): Collection
    {
        $team->loadMissing('division.head');

        return self::level($team, TeamLevel::Leader)
            ->merge(self::level($team, TeamLevel::Coordinator))
            ->push($team->division?->head)
            ->filter()
            ->unique('id')
            ->values();
    }

    /**
     * Active members (with an account), for assigning duties.
     *
     * @return Collection<int, TeamMember>
     */
    public static function active(Team $team): Collection
    {
        return TeamMember::query()
            ->with('user')
            ->where('team_id', $team->id)
            ->where('status', TeamMemberStatus::Active->value)
            ->whereNotNull('user_id')
            ->get()
            ->filter(fn (TeamMember $member) => $member->user !== null)
            ->sortBy(fn (TeamMember $member) => mb_strtolower($member->user->name))
            ->values();
    }

    /**
     * @param  iterable<User|null>  $users
     * @return Collection<int, User>
     */
    public static function except(iterable $users, ?User $user): Collection
    {
        return collect($users)->filter()->reject(fn (User $item) => $user !== null && $item->id === $user->id)->unique('id')->values();
    }
}
