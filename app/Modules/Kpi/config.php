<?php

// Settings for the Laporan KPI module, read with config('modules.kpi.*').
// The report only adds up points; leaders decide what to do with it.

return [

    'enabled' => (bool) env('MODULE_KPI_ENABLED', true),

    // Default weights. Each team changes them in its KPI page.
    'defaults' => [
        // Every servant starts the month with this score.
        'base' => 100,
        // Late: from this many minutes, subtract these points (highest tier wins).
        'late_tiers' => [
            ['from' => 1, 'points' => 2],
            ['from' => 11, 'points' => 5],
            ['from' => 31, 'points' => 10],
        ],
        // Did not come without izin.
        'absent' => 15,
        // Izin asked after the deadline (H-x).
        'late_leave' => 3,
        // Izin on the day itself / just before the duty.
        'sudden_leave' => 5,
        // This many izin in a row is flagged...
        'leave_streak' => 3,
        // ...and costs these points (leaders judge whether it is reasonable).
        'leave_streak_points' => 10,
        // Notes written by leaders.
        'warning' => 5,
        'fatal' => 20,
        'behavior' => 10,
        // Scores below this are highlighted on the dashboard.
        'attention_below' => 75,
    ],

];
