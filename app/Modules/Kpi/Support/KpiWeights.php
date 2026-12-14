<?php

namespace App\Modules\Kpi\Support;

use App\Modules\Teams\Models\Team;

/**
 * A team's KPI weights (team.settings['kpi']), falling back to the defaults.
 */
class KpiWeights
{
    /**
     * @return array<string, mixed>
     */
    public static function for(Team $team): array
    {
        $weights = [...config('modules.kpi.defaults'), ...data_get($team->settings ?? [], 'kpi', [])];
        $weights['late_tiers'] = collect($weights['late_tiers'])
            ->map(fn (array $tier) => ['from' => (int) $tier['from'], 'points' => (int) $tier['points']])
            ->sortBy('from')
            ->values()
            ->all();

        return $weights;
    }

    /**
     * @return array<string, list<string>>
     */
    public static function rules(): array
    {
        $points = ['required', 'integer', 'between:0,100'];

        return [
            'base' => ['required', 'integer', 'between:1,1000'],
            'late_tiers' => ['present', 'array', 'max:10'],
            'late_tiers.*.from' => ['required', 'integer', 'between:1,600', 'distinct'],
            'late_tiers.*.points' => $points,
            'absent' => $points,
            'late_leave' => $points,
            'sudden_leave' => $points,
            'leave_streak' => ['required', 'integer', 'between:2,20'],
            'leave_streak_points' => $points,
            'warning' => $points,
            'fatal' => $points,
            'behavior' => $points,
            'attention_below' => ['required', 'integer', 'between:0,1000'],
        ];
    }

    /**
     * Points for coming this many minutes late (the highest tier reached).
     *
     * @param  array<string, mixed>  $weights
     */
    public static function latePoints(array $weights, int $minutes): int
    {
        $points = 0;

        foreach ($weights['late_tiers'] as $tier) {
            if ($minutes >= $tier['from']) {
                $points = $tier['points'];
            }
        }

        return $points;
    }
}
