<?php

namespace App\Modules\Kpi\Support;

use App\Modules\Attendance\Models\Checkin;
use App\Modules\Attendance\Support\AttendanceRules;
use App\Modules\Kpi\Enums\KpiNoteType;
use App\Modules\Kpi\Models\KpiNote;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Adds up a team's month into one score per servant. It is a report only:
 * leaders read the breakdown and decide.
 */
class KpiReport
{
    /**
     * @return array{weights: array<string, mixed>, rows: list<array<string, mixed>>, summary: array<string, mixed>}
     */
    public function team(Team $team, CarbonInterface $month): array
    {
        $weights = KpiWeights::for($team);
        [$from, $to] = self::range($month);

        $members = TeamMember::query()
            ->with('user:id,name,email')
            ->where('team_id', $team->id)
            ->where('status', TeamMemberStatus::Active->value)
            ->whereNotNull('user_id')
            ->get()
            ->filter(fn (TeamMember $m) => $m->user !== null)
            ->keyBy('user_id');
        $userIds = $members->keys();

        // Duties: published, not handed over, from the last six months so a
        // run of izin that started earlier is still seen.
        $assignments = Assignment::query()
            ->with('event:id,starts_at,arrive_by')
            ->whereIn('user_id', $userIds)
            ->where('status', '!=', AssignmentStatus::Swapped->value)
            ->whereHas('event', fn ($query) => $query
                ->where('team_id', $team->id)
                ->whereBetween('starts_at', [$from->copy()->subMonths(6), $to])
                ->where('starts_at', '<=', now())
                ->whereHas('roster', fn ($query) => $query->where('status', RosterStatus::Published->value)))
            ->get()
            ->sortBy(fn (Assignment $a) => $a->event->starts_at)
            ->groupBy('user_id');
        $checkins = Checkin::query()->whereIn('assignment_id', $assignments->flatten()->pluck('id'))->get()->keyBy('assignment_id');

        $leaves = Leave::query()
            ->where('team_id', $team->id)
            ->whereIn('user_id', $userIds)
            ->whereNotIn('status', [LeaveStatus::Rejected->value, LeaveStatus::Cancelled->value])
            ->whereDate('starts_on', '>=', $from->copy()->setTimezone(ScheduleSettings::timezone())->toDateString())
            ->whereDate('starts_on', '<=', $to->copy()->setTimezone(ScheduleSettings::timezone())->toDateString())
            ->get()
            ->groupBy('user_id');

        $notes = KpiNote::query()
            ->where('team_id', $team->id)
            ->whereIn('user_id', $userIds)
            ->whereBetween('occurred_on', [$from->copy()->setTimezone(ScheduleSettings::timezone())->startOfDay()->toDateString(), $to->copy()->setTimezone(ScheduleSettings::timezone())->toDateString().' 23:59:59'])
            ->get()
            ->groupBy('user_id');

        $rows = $members->map(fn (TeamMember $member) => $this->row(
            $member,
            $weights,
            $assignments->get($member->user_id, collect()),
            $checkins,
            $leaves->get($member->user_id, collect()),
            $notes->get($member->user_id, collect()),
            $from,
            $to,
        ))->sortBy([['score', 'asc'], ['name', 'asc']])->values();

        return [
            'weights' => $weights,
            'rows' => $rows->all(),
            'summary' => [
                'members' => $rows->count(),
                'average' => $rows->isEmpty() ? null : (int) round($rows->avg('score')),
                'attention' => $rows->where('attention', true)->count(),
                'present' => $rows->sum('present'),
                'late' => $rows->sum('late'),
                'absent' => $rows->sum('absent'),
                'excused' => $rows->sum('excused'),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $weights
     * @param  Collection<int, Assignment>  $assignments
     * @param  Collection<int, Checkin>  $checkins
     * @param  Collection<int, Leave>  $leaves
     * @param  Collection<int, KpiNote>  $notes
     * @return array<string, mixed>
     */
    private function row(TeamMember $member, array $weights, Collection $assignments, Collection $checkins, Collection $leaves, Collection $notes, CarbonInterface $from, CarbonInterface $to): array
    {
        $count = ['present' => 0, 'late' => 0, 'absent' => 0, 'excused' => 0];
        $lateMinutes = 0;
        $latePoints = 0;
        $streaks = 0;
        $run = 0;

        foreach ($assignments->values() as $i => $assignment) {
            $status = AttendanceRules::status($assignment, $checkins->get($assignment->id));
            $inMonth = $assignment->event->starts_at->betweenIncluded($from, $to);

            // A run of izin counts once, in the month where it reaches the limit.
            $run = $status === AttendanceRules::EXCUSED ? $run + 1 : 0;

            if ($run === (int) $weights['leave_streak'] && $inMonth) {
                $streaks++;
            }

            if (! $inMonth || ! isset($count[$status])) {
                continue;
            }

            $count[$status]++;

            if ($status === AttendanceRules::LATE) {
                $minutes = (int) $checkins->get($assignment->id)?->late_minutes;
                $lateMinutes += $minutes;
                $latePoints += KpiWeights::latePoints($weights, $minutes);
            }
        }

        $lateLeaves = $leaves->where('is_late', true)->where('is_sudden', false)->count();
        $suddenLeaves = $leaves->where('is_sudden', true)->count();
        $noteCounts = collect(KpiNoteType::cases())->mapWithKeys(fn (KpiNoteType $type) => [$type->value => $notes->where('type', $type)->count()]);

        $deductions = array_values(array_filter([
            ['label' => "Telat {$count['late']}x ({$lateMinutes} menit)", 'points' => $latePoints],
            ['label' => "Tidak hadir {$count['absent']}x", 'points' => $count['absent'] * (int) $weights['absent']],
            ['label' => "Izin lewat batas {$lateLeaves}x", 'points' => $lateLeaves * (int) $weights['late_leave']],
            ['label' => "Izin mendadak {$suddenLeaves}x", 'points' => $suddenLeaves * (int) $weights['sudden_leave']],
            ['label' => "Izin {$weights['leave_streak']}x berturut-turut ({$streaks}x)", 'points' => $streaks * (int) $weights['leave_streak_points']],
            ...collect(KpiNoteType::cases())->map(fn (KpiNoteType $type) => [
                'label' => "{$type->label()} {$noteCounts[$type->value]}x",
                'points' => $noteCounts[$type->value] * (int) $weights[$type->value],
            ])->all(),
        ], fn (array $d) => $d['points'] > 0));

        $score = max(0, (int) $weights['base'] - array_sum(array_column($deductions, 'points')));

        return [
            'userId' => $member->user_id,
            'name' => $member->user?->name,
            'email' => $member->user?->email,
            'level' => $member->level->label(),
            'duties' => array_sum($count),
            ...$count,
            'lateMinutes' => $lateMinutes,
            'lateLeaves' => $lateLeaves,
            'suddenLeaves' => $suddenLeaves,
            'streaks' => $streaks,
            'notes' => $noteCounts,
            'deductions' => $deductions,
            'score' => $score,
            'attention' => $score < (int) $weights['attention_below'],
        ];
    }

    /**
     * The month's first and last moment, in UTC.
     *
     * @return array{0: CarbonInterface, 1: CarbonInterface}
     */
    public static function range(CarbonInterface $month): array
    {
        $tz = ScheduleSettings::timezone();
        $local = $month->copy()->setTimezone($tz);

        return [$local->copy()->startOfMonth()->startOfDay()->utc(), $local->copy()->endOfMonth()->endOfDay()->utc()];
    }

    public static function month(Request $request): CarbonInterface
    {
        $value = (string) $request->input('bulan', '');
        $tz = ScheduleSettings::timezone();

        return (preg_match('/^\d{4}-\d{2}$/', $value) ? Carbon::createFromFormat('Y-m-d', "{$value}-01", $tz) : now($tz))->startOfMonth();
    }
}
