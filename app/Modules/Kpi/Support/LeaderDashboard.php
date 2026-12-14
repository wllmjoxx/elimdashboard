<?php

namespace App\Modules\Kpi\Support;

use App\Models\User;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Enums\SwapStatus;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Carbon\CarbonInterface;

/**
 * The leaders' dashboard: this month's KPI per team, who needs attention,
 * recent swaps and izin waiting for an answer.
 */
class LeaderDashboard
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly KpiReport $report,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function for(User $user, CarbonInterface $month): array
    {
        $tz = ScheduleSettings::timezone();

        return $this->access->teams($user)
            ->filter(fn (Team $team) => $this->access->can($user, $team, TeamAbility::Kpi))
            ->map(function (Team $team) use ($user, $month, $tz) {
                $report = $this->report->team($team, $month);

                return [
                    'id' => $team->id,
                    'name' => $team->name,
                    'summary' => $report['summary'],
                    'attention' => collect($report['rows'])->where('attention', true)->take(8)
                        ->map(fn (array $row) => ['name' => $row['name'], 'score' => $row['score'], 'deductions' => $row['deductions']])
                        ->values(),
                    'swaps' => $this->access->can($user, $team, TeamAbility::Swaps) ? Swap::query()
                        ->with(['requester:id,name', 'target:id,name', 'assignment.event', 'assignment.position'])
                        ->where('team_id', $team->id)
                        ->where('status', SwapStatus::Accepted->value)
                        ->where('responded_at', '>=', now()->subDays(30))
                        ->latest('responded_at')
                        ->take(10)
                        ->get()
                        ->map(fn (Swap $swap) => [
                            'id' => $swap->id,
                            'from' => $swap->requester?->name,
                            'to' => $swap->target?->name,
                            'duty' => $swap->assignment ? "{$swap->assignment->position->name} · {$swap->assignment->event->label()}" : null,
                            'when' => $swap->responded_at?->copy()->setTimezone($tz)->locale('id')->translatedFormat('j M H:i'),
                        ])
                        ->values() : [],
                    'pendingLeaves' => $this->access->can($user, $team, TeamAbility::Leave)
                        ? Leave::query()->where('team_id', $team->id)->where('status', LeaveStatus::Pending->value)->count()
                        : 0,
                ];
            })
            ->values()
            ->all();
    }
}
