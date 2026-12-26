<?php

namespace App\Modules\Schedules\Support;

use App\Models\User;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Enums\SwapStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\EventPosition;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Position;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Support\TeamAccess;
use Illuminate\Support\Carbon;

/**
 * Schedule data for the web pages and the app.
 */
class ScheduleView
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly Rosters $rosters,
        private readonly Leaves $leaves,
        private readonly Swaps $swaps,
        private readonly RosterStats $stats,
    ) {}

    public function canManage(User $user, Team $team): bool
    {
        return $this->access->can($user, $team, TeamAbility::Schedule);
    }

    /**
     * Drafts are seen by those who make or approve schedules; everyone in
     * the team sees published months.
     */
    public function canSee(User $user, Team $team, Roster $roster): bool
    {
        return $roster->isPublished()
            ? $this->access->canView($user, $team)
            : $this->canManage($user, $team) || $this->access->rank($user, $team) >= TeamLevel::Leader->rank();
    }

    /**
     * @return array<string, mixed>
     */
    public function roster(Team $team, Roster $roster, User $user): array
    {
        $roster->loadMissing(['leaderApprover', 'coordinatorApprover']);
        $events = $roster->events()->with(['needs.position', 'assignments.user:id,name'])->get();
        $manage = $this->canManage($user, $team) && $roster->status->editable();
        $month = Carbon::parse($roster->month->toDateString(), ScheduleSettings::timezone());
        $regular = $this->stats->regularNames($team);

        return [
            'id' => $roster->id,
            'month' => $roster->month->format('Y-m'),
            'label' => $roster->label(),
            'previous' => $month->copy()->subMonthNoOverflow()->format('Y-m'),
            'next' => $month->copy()->addMonthNoOverflow()->format('Y-m'),
            'status' => $roster->status->value,
            'statusLabel' => $roster->status->label(),
            'publishOn' => ScheduleSettings::publishDate($team, $month)->toDateString(),
            'leaveDeadline' => ScheduleSettings::leaveDeadline($team, $month)->toDateString(),
            'approvals' => [
                'leader' => $roster->leader_approved_at ? ['name' => $roster->leaderApprover?->name, 'at' => $roster->leader_approved_at->toIso8601String()] : null,
                'coordinator' => $roster->coordinator_approved_at ? ['name' => $roster->coordinatorApprover?->name, 'at' => $roster->coordinator_approved_at->toIso8601String()] : null,
            ],
            'rejectionNote' => $roster->status === RosterStatus::Rejected ? $roster->rejection_note : null,
            'can' => [
                'manage' => $manage,
                'submit' => $manage && in_array($roster->status, [RosterStatus::Draft, RosterStatus::Rejected], true) && $events->isNotEmpty(),
                'submitPublishes' => $manage && $this->rosters->submitPublishes($roster, $user),
                'approve' => $this->rosters->approvalSlot($roster, $user) !== null,
                'withdraw' => $this->rosters->canWithdraw($roster, $user),
                'reject' => $roster->status === RosterStatus::Submitted && $this->access->rank($user, $team) >= TeamLevel::Leader->rank(),
            ],
            'events' => $events->map(fn (ScheduleEvent $event) => $this->event($event, $regular))->values(),
            // Per-week view and the counters beside it.
            'weeks' => $this->stats->weeks($roster),
            // Counters are for those who make or approve the schedule.
            'people' => $this->canManage($user, $team) || $this->access->rank($user, $team) >= TeamLevel::Leader->rank()
                ? $this->stats->people($team, $roster, $events)
                : [],
            'leaves' => Leave::query()->with('user:id,name')
                ->where('team_id', $team->id)
                ->whereIn('status', [LeaveStatus::Approved->value, LeaveStatus::Pending->value])
                ->whereDate('starts_on', '<=', $month->copy()->endOfMonth()->toDateString())
                ->whereDate('ends_on', '>=', $month->toDateString())
                ->orderBy('starts_on')
                ->get()
                ->map(fn (Leave $leave) => $this->leave($leave)),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    /**
     * @param  list<string>|null  $regular  lower-case names of regular services
     */
    public function event(ScheduleEvent $event, ?array $regular = null): array
    {
        return [
            'id' => $event->id,
            'name' => $event->name,
            'date' => $event->local('starts_at')->toDateString(),
            'dateLabel' => $event->local('starts_at')->translatedFormat('l, j F Y'),
            'startsAt' => $event->local('starts_at')->format('H:i'),
            'rehearsalAt' => $event->rehearsal_at ? $event->local('rehearsal_at')->format('H:i') : null,
            'arriveBy' => $event->local('arrive_by')->format('H:i'),
            'notes' => $event->notes,
            'venue' => $event->venue,
            'rehearsalNotes' => $event->rehearsal_notes,
            'songs' => $event->songs,
            'week' => RosterStats::weekKey($event),
            'weekday' => $event->local('starts_at')->translatedFormat('l'),
            // Regular service (Pagi, Sore…) or komisi / special one.
            'regular' => $event->kind !== null ? $event->kind === ScheduleEvent::RAYA : ($regular === null || in_array(mb_strtolower(trim($event->name)), $regular, true)),
            'needs' => $event->needs->sortBy(fn (EventPosition $need) => $need->position->sort)->map(fn (EventPosition $need) => [
                'positionId' => $need->position_id,
                'position' => $need->position->name,
                'needed' => $need->needed,
                'people' => $event->assignments
                    ->where('position_id', $need->position_id)
                    ->where('status', '!=', AssignmentStatus::Swapped)
                    ->map(fn (Assignment $a) => ['assignmentId' => $a->id, 'userId' => $a->user_id, 'name' => $a->user?->name, 'status' => $a->status->value, 'statusLabel' => $a->status->label(), 'viaSwap' => $a->swapped_from_id !== null])
                    ->values(),
            ])->values(),
        ];
    }

    /**
     * Team setup for the roster page: positions, members to assign, settings.
     *
     * @return array<string, mixed>
     */
    public function setup(Team $team, bool $withEmails = false): array
    {
        return [
            'positions' => Position::query()->where('team_id', $team->id)->orderBy('sort')->orderBy('name')->get()
                ->map(fn (Position $p) => ['id' => $p->id, 'name' => $p->name, 'defaultSlots' => $p->default_slots, 'sort' => $p->sort]),
            // Emails only for schedule makers: they type them in the sheet.
            'members' => TeamPeople::active($team)->map(fn (TeamMember $m) => [
                'userId' => $m->user_id,
                'name' => $m->user->name,
                'level' => $m->level->label(),
                ...($withEmails ? ['email' => $m->user->email] : []),
            ])->values(),
            'settings' => ScheduleSettings::all($team),
            // Step 1 of making a month: every service has its posts.
            'postsReady' => ScheduleSettings::postsReady($team),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function leave(Leave $leave): array
    {
        return [
            'id' => $leave->id,
            'name' => $leave->user?->name,
            'range' => $this->leaves->range($leave),
            'startsOn' => $leave->starts_on->toDateString(),
            'endsOn' => $leave->ends_on->toDateString(),
            'reason' => $leave->reason,
            'status' => $leave->status->value,
            'statusLabel' => $leave->status->label(),
            'isLate' => $leave->is_late,
            'isSudden' => $leave->is_sudden,
            'reviewNote' => $leave->review_note,
            'reviewer' => $leave->reviewer?->name,
            'reviewedAt' => $leave->reviewed_at?->toIso8601String(),
            'sentAt' => $leave->created_at?->toIso8601String(),
        ];
    }

    /**
     * The servant's own schedule: upcoming duties, swaps, izin.
     *
     * @return array<string, mixed>
     */
    public function mine(User $user): array
    {
        $memberships = $this->access->memberships($user);
        $teamIds = $memberships->pluck('team_id');

        $duties = Assignment::query()
            ->with(['event.team', 'event.roster', 'position'])
            ->where('user_id', $user->id)
            ->whereIn('status', [AssignmentStatus::Assigned->value, AssignmentStatus::Excused->value])
            ->whereHas('event', fn ($query) => $query->where('starts_at', '>=', now()->subHours(12))
                ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value)))
            ->get()
            ->sortBy(fn (Assignment $a) => $a->event->starts_at)
            ->values();

        $swapQuery = fn () => Swap::query()->with(['assignment.event', 'assignment.position', 'targetAssignment.event', 'targetAssignment.position', 'requester:id,name', 'target:id,name']);

        // Teammates and their coming duties, to pick whom to swap with.
        $teams = $memberships->map(function (TeamMember $membership) use ($user, $duties) {
            $team = $membership->team;
            $today = now(ScheduleSettings::timezone());

            return [
                'id' => $team->id,
                'name' => $team->name,
                'members' => TeamPeople::active($team)->reject(fn (TeamMember $m) => $m->user_id === $user->id)
                    ->map(fn (TeamMember $m) => ['userId' => $m->user_id, 'name' => $m->user->name])->values(),
                'duties' => Assignment::query()->with(['event', 'position'])
                    ->where('status', AssignmentStatus::Assigned->value)
                    ->where('user_id', '!=', $user->id)
                    ->whereHas('event', fn ($query) => $query->where('team_id', $team->id)->where('starts_at', '>', now())
                        ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value)))
                    ->get()
                    ->map(fn (Assignment $a) => ['assignmentId' => $a->id, 'userId' => $a->user_id, 'label' => $this->swaps->describe($a)])
                    ->values(),
                // Izin: any day of a month that is not out yet, else only the
                // days this person serves.
                'publishedMonths' => $this->leaves->publishedMonths($team, $today),
                'myDuties' => $duties->filter(fn (Assignment $a) => $a->event->team_id === $team->id && $a->status === AssignmentStatus::Assigned)
                    ->map(fn (Assignment $a) => [
                        'date' => $a->event->local('starts_at')->toDateString(),
                        'label' => $a->event->local('starts_at')->translatedFormat('D, j M')." · {$a->event->name}, {$a->position->name}",
                    ])
                    ->values(),
                'leaveDeadlines' => collect(range(0, 6))->mapWithKeys(function (int $i) use ($team, $today) {
                    $month = $today->copy()->startOfMonth()->addMonths($i);

                    return [$month->format('Y-m') => ScheduleSettings::leaveDeadline($team, $month)->toDateString()];
                }),
                // For app versions up to 1.3.6: services of the team.
                'services' => ScheduleEvent::query()
                    ->where('team_id', $team->id)
                    ->where('starts_at', '>=', now()->startOfDay())
                    ->orderBy('starts_at')
                    ->limit(60)
                    ->get()
                    ->map(fn (ScheduleEvent $event) => [
                        'date' => $event->local('starts_at')->toDateString(),
                        'label' => $event->local('starts_at')->translatedFormat('D, j M').' · '.$event->name,
                    ])
                    ->values(),
                'leaveDeadline' => ScheduleSettings::leaveDeadline($team, now(ScheduleSettings::timezone())->addMonthNoOverflow()->startOfMonth())->toDateString(),
            ];
        })->values();

        return [
            'duties' => $duties->map(fn (Assignment $a) => [
                'assignmentId' => $a->id,
                'teamId' => $a->event->team_id,
                'team' => $a->event->team->name,
                'event' => $a->event->name,
                'dateLabel' => $a->event->local('starts_at')->translatedFormat('l, j F Y'),
                'startsAt' => $a->event->local('starts_at')->format('H:i'),
                'arriveBy' => $a->event->local('arrive_by')->format('H:i'),
                'rehearsalAt' => $a->event->rehearsal_at ? $a->event->local('rehearsal_at')->format('H:i') : null,
                'position' => $a->position->name,
                // Details of special services, for the servant's card.
                'venue' => $a->event->venue,
                'rehearsalNotes' => $a->event->rehearsal_notes,
                'songs' => $a->event->songs,
                'notes' => $a->event->notes,
                'status' => $a->status->value,
                'statusLabel' => $a->status->label(),
                'viaSwap' => $a->swapped_from_id !== null,
                'canSwap' => $canSwap = $a->status === AssignmentStatus::Assigned && $a->event->starts_at->isFuture(),
                // Teammates who are free that day, to ask as a replacement.
                'candidates' => $canSwap ? $this->swaps->candidates($a) : [],
                'date' => $a->event->local('starts_at')->toDateString(),
            ]),
            'incoming' => $swapQuery()->where('target_user_id', $user->id)->where('status', SwapStatus::Pending->value)->latest()->get()->map(fn (Swap $s) => $this->swap($s)),
            'outgoing' => $swapQuery()->where('requester_id', $user->id)->latest()->limit(20)->get()->map(fn (Swap $s) => $this->swap($s)),
            'answered' => $swapQuery()->where('target_user_id', $user->id)->where('status', '!=', SwapStatus::Pending->value)->latest()->limit(20)->get()->map(fn (Swap $s) => $this->swap($s)),
            'leaves' => Leave::query()->with('reviewer:id,name')->where('user_id', $user->id)->whereIn('team_id', $teamIds)->latest()->limit(20)->get()->map(fn (Leave $l) => $this->leave($l) + ['team' => $memberships->firstWhere('team_id', $l->team_id)?->team->name]),
            'teams' => $teams,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function swap(Swap $swap): array
    {
        return [
            'id' => $swap->id,
            'from' => $swap->requester?->name,
            'to' => $swap->target?->name,
            'duty' => $swap->assignment ? $this->swaps->describe($swap->assignment) : null,
            'exchange' => $swap->targetAssignment ? $this->swaps->describe($swap->targetAssignment) : null,
            'message' => $swap->message,
            'status' => $swap->status->value,
            'statusLabel' => $swap->status->label(),
            'warnings' => $swap->status === SwapStatus::Pending && $swap->assignment
                ? $this->swaps->warnings($swap->assignment, $swap->target_user_id, $swap->targetAssignment)
                : [],
            'sentAt' => $swap->created_at?->toIso8601String(),
            'respondedAt' => $swap->responded_at?->toIso8601String(),
        ];
    }
}
