<?php

namespace App\Modules\Schedules\Support;

use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Teams\Models\Team;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * The counters a schedule maker keeps next to the sheet: weeks of the
 * month, how often each person serves per week and per regular service,
 * which services are "komisi" (not regular), and the positions each person
 * holds most often.
 */
class RosterStats
{
    /** Months looked back for "posisi tersering", this one included. */
    public const HISTORY_MONTHS = 6;

    /**
     * Monday–Sunday weeks touching the month, keyed by their Monday.
     *
     * @return list<array{key: string, label: string, sunday: string}>
     */
    public function weeks(Roster $roster): array
    {
        $tz = ScheduleSettings::timezone();
        $month = Carbon::parse($roster->month->toDateString(), $tz)->startOfMonth();
        $day = $month->copy()->startOfWeek(Carbon::MONDAY);
        $end = $month->copy()->endOfMonth();
        $weeks = [];

        for ($n = 1; $day->lte($end); $day->addWeek(), $n++) {
            $sunday = $day->copy()->addDays(6);
            $weeks[] = [
                'key' => $day->toDateString(),
                'label' => "Minggu {$n}",
                'sunday' => $sunday->toDateString(),
            ];
        }

        return $weeks;
    }

    public static function weekKey(ScheduleEvent $event): string
    {
        return $event->local('starts_at')->startOfWeek(Carbon::MONDAY)->toDateString();
    }

    /**
     * Names of the team's regular services (lower-case), to tell regular
     * services from komisi and other special ones.
     *
     * @return list<string>
     */
    public function regularNames(Team $team): array
    {
        return collect((array) ScheduleSettings::get($team, 'services'))
            ->map(fn ($service) => mb_strtolower(trim((string) ($service['name'] ?? ''))))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    /**
     * @param  list<string>  $regular
     */
    public function isRegular(ScheduleEvent $event, array $regular): bool
    {
        return $event->kind !== null
            ? $event->kind === ScheduleEvent::RAYA
            : in_array(mb_strtolower(trim($event->name)), $regular, true);
    }

    /**
     * Per person: how often on Ibadah Raya and on komisi services this
     * month, each per week, and the positions held most often lately.
     *
     * @param  Collection<int, ScheduleEvent>  $events  with assignments.user
     * @param  list<array{userId: int, name: string|null, event: ScheduleEvent}>|null  $duties  from a draft, instead of what is saved
     * @return list<array<string, mixed>>
     */
    public function people(Team $team, Roster $roster, Collection $events, ?array $duties = null): array
    {
        $regular = $this->regularNames($team);
        $people = [];

        $duties ??= $events->flatMap(fn (ScheduleEvent $event) => $event->assignments
            ->where('status', '!=', AssignmentStatus::Swapped)
            ->map(fn (Assignment $a) => ['userId' => $a->user_id, 'name' => $a->user?->name, 'event' => $event]))->all();

        foreach ($duties as ['userId' => $id, 'name' => $name, 'event' => $event]) {
            $week = self::weekKey($event);
            $kind = $this->isRegular($event, $regular) ? ScheduleEvent::RAYA : ScheduleEvent::KOMISI;

            $people[$id] ??= [
                'userId' => $id,
                'name' => $name,
                'total' => 0,
                'weeks' => [],
                ScheduleEvent::RAYA => ['total' => 0, 'weeks' => []],
                ScheduleEvent::KOMISI => ['total' => 0, 'weeks' => []],
            ];
            $people[$id]['total']++;
            $people[$id]['weeks'][$week] = ($people[$id]['weeks'][$week] ?? 0) + 1;
            $people[$id][$kind]['total']++;
            $people[$id][$kind]['weeks'][$week] = ($people[$id][$kind]['weeks'][$week] ?? 0) + 1;
        }

        $top = $this->topPositions($team, $roster);

        return collect($people)
            ->map(fn (array $person) => $person + ['topPositions' => $top[$person['userId']] ?? []])
            ->sortBy([['total', 'desc'], ['name', 'asc']])
            ->values()
            ->all();
    }

    /**
     * Each person's most held positions over the last few months: the top
     * three, leaving out positions held only once.
     *
     * @return array<int, list<array{position: string, count: int}>>
     */
    public function topPositions(Team $team, Roster $roster, int $limit = 3): array
    {
        $from = Carbon::parse($roster->month->toDateString())->subMonthsNoOverflow(self::HISTORY_MONTHS - 1)->toDateString();

        return Assignment::query()
            ->join('schedule_events', 'schedule_events.id', '=', 'schedule_assignments.event_id')
            ->join('schedule_rosters', 'schedule_rosters.id', '=', 'schedule_events.roster_id')
            ->join('schedule_positions', 'schedule_positions.id', '=', 'schedule_assignments.position_id')
            ->where('schedule_events.team_id', $team->id)
            ->whereDate('schedule_rosters.month', '>=', $from)
            ->whereDate('schedule_rosters.month', '<=', $roster->month->toDateString())
            ->where('schedule_assignments.status', '!=', AssignmentStatus::Swapped->value)
            ->selectRaw('schedule_assignments.user_id as user_id, schedule_positions.name as position, count(*) as aggregate')
            ->groupBy('schedule_assignments.user_id', 'schedule_positions.name')
            ->get()
            ->groupBy('user_id')
            // Only positions held more than once, the top three.
            ->map(fn (Collection $rows) => $rows->where('aggregate', '>=', 2)->sortByDesc('aggregate')->take($limit)
                ->map(fn ($row) => ['position' => (string) $row->position, 'count' => (int) $row->aggregate])
                ->values()
                ->all())
            ->all();
    }
}
