<?php

// Settings for the Absensi module, read with config('modules.attendance.*').

return [

    'enabled' => (bool) env('MODULE_ATTENDANCE_ENABLED', true),

    // Check-in opens this many minutes before "harus tiba".
    'open_minutes_before' => 60,

    // ...and closes this many minutes after the service starts.
    'close_minutes_after_start' => 120,

    // "Lupa absen" can be asked for this many days after check-in closed.
    'request_days' => 7,

    // Defaults for a church site (Admin sets the real one in the panel).
    'site' => [
        'radius_m' => 50,
        // GPS readings less precise than this are refused.
        'max_accuracy_m' => 50,
    ],

    // Reminders. Each team can change these in its settings.
    'defaults' => [
        // Remind daily this many days before a duty, until "Konfirmasi hadir".
        'reminder_days' => 3,
        // Local time of the daily reminder.
        'reminder_time' => '18:00',
    ],

    // How long the "Konfirmasi hadir" link in an email stays valid, in days.
    'confirm_link_days' => 14,

];
