<?php

// Settings for the Jadwal Pelayanan module, read with config('modules.schedules.*').
// Each team can change the "defaults" in its own settings.

return [

    'enabled' => (bool) env('MODULE_SCHEDULES_ENABLED', true),

    'timezone' => 'Asia/Jakarta',

    'defaults' => [
        // When the month's schedule comes out (ScheduleSettings): 'first' day
        // of the month, 'first_week', or 'previous': on publish_day of the
        // month before.
        'publish_when' => 'first',
        'publish_day' => 25,
        // Izin for a month must be sent this many days before the last day of
        // the month before; later ones are marked "terlambat".
        'leave_deadline_days' => 7,
        // Izin sent less than this many hours before arrive_by is "mendadak".
        'sudden_leave_hours' => 12,
        // Without rehearsal, servants arrive this many minutes before the service.
        'arrive_minutes_before_service' => 90,
        // With rehearsal, they arrive this many minutes before it.
        'arrive_minutes_before_rehearsal' => 30,
        // Regular services the template starts from (weekday: 0 = Minggu).
        'services' => [
            ['name' => 'Ibadah Raya', 'weekday' => 0, 'time' => '08:00'],
        ],
    ],

    // Biggest Excel upload, in kilobytes.
    'upload_max_kb' => 2048,
    // Unpacked size of an uploaded .xlsx (guards the Excel reader's memory).
    'upload_unpacked_max_kb' => 20480,

];
