<?php

namespace App\Modules\Attendance\Support;

use App\Models\User;
use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Models\Confirmation;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Attendance data for the web pages and the app.
 */
class AttendanceView
{
    /**
     * The servant's duties from a few hours ago to two weeks ahead.
     *
     * @return list<array<string, mixed>>
     */
    public function mine(User $user): array
    {
        $assignments = Assignment::query()
            ->with(['event.team', 'position'])
            ->where('user_id', $user->id)
            ->whereIn('status', [AssignmentStatus::Assigned->value, AssignmentStatus::Excused->value])
            ->whereHas('event', fn ($query) => $query
                ->whereBetween('starts_at', [now()->subHours(6), now()->addDays(14)])
                ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value)))
            ->get()
            ->sortBy(fn (Assignment $a) => $a->event->starts_at)
            ->values();

        return $this->rows($assignments)->all();
    }

    /**
     * A team's attendance in a month, for leaders.
     *
     * @return array<string, mixed>
     */
    public function team(Team $team, CarbonInterface $month): array
    {
        $tz = ScheduleSettings::timezone();
        $from = $month->copy()->startOfMonth()->setTimezone($tz)->startOfDay()->utc();
        $to = $month->copy()->endOfMonth()->setTimezone($tz)->endOfDay()->utc();

        $events = ScheduleEvent::query()
            ->with(['assignments' => fn ($query) => $query->where('status', '!=', AssignmentStatus::Swapped->value)->with(['user:id,name', 'position'])])
            ->where('team_id', $team->id)
            ->whereBetween('starts_at', [$from, $to])
            ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value))
            ->orderBy('starts_at')
            ->get();

        $rows = $this->rows($events->flatMap(fn (ScheduleEvent $e) => $e->assignments->each(fn (Assignment $a) => $a->setRelation('event', $e)->event->setRelation('team', $team))));

        return [
            'events' => $events->map(fn (ScheduleEvent $event) => [
                'id' => $event->id,
                'label' => $event->label(),
                'arriveBy' => $event->local('arrive_by')->format('H:i'),
                'rows' => $rows->where('eventId', $event->id)->values(),
            ])->values(),
            'summary' => collect([AttendanceRules::PRESENT, AttendanceRules::LATE, AttendanceRules::ABSENT, AttendanceRules::EXCUSED])
                ->mapWithKeys(fn (string $status) => [$status => $rows->where('status', $status)->count()]),
        ];
    }

    /**
     * @param  Collection<int, Assignment>  $assignments
     * @return Collection<int, array<string, mixed>>
     */
    private function rows(Collection $assignments): Collection
    {
        $ids = $assignments->pluck('id');
        $checkins = Checkin::query()->whereIn('assignment_id', $ids)->get()->keyBy('assignment_id');
        $confirmed = Confirmation::query()->whereIn('assignment_id', $ids)->pluck('confirmed_at', 'assignment_id');
        $tz = ScheduleSettings::timezone();

        return $assignments->map(function (Assignment $a) use ($checkins, $confirmed, $tz) {
            $event = $a->event;
            $checkin = $checkins->get($a->id);
            $status = AttendanceRules::status($a, $checkin);

            return [
                'assignmentId' => $a->id,
                'eventId' => $event->id,
                'name' => $a->user?->name,
                'team' => $event->team?->name,
                'event' => $event->name,
                'dateLabel' => $event->local('starts_at')->translatedFormat('l, j F Y'),
                'startsAt' => $event->local('starts_at')->format('H:i'),
                'arriveBy' => $event->local('arrive_by')->format('H:i'),
                'opensAt' => AttendanceRules::opensAt($event)->setTimezone($tz)->format('H:i'),
                'position' => $a->position->name,
                'status' => $status,
                'statusLabel' => AttendanceRules::label($status, $checkin),
                'confirmed' => $confirmed->has($a->id),
                'canConfirm' => ! $confirmed->has($a->id) && $a->status === AssignmentStatus::Assigned && $event->starts_at->isFuture(),
                'canCheckIn' => $status === AttendanceRules::OPEN,
                'checkin' => $checkin ? [
                    'time' => $checkin->checked_in_at->copy()->setTimezone($tz)->format('H:i'),
                    'lateMinutes' => $checkin->late_minutes,
                    'method' => $checkin->method,
                    'note' => $checkin->correction_note,
                ] : null,
            ];
        })->values();
    }
}
