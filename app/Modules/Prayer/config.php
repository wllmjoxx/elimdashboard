<?php

// Settings for the Doa Mingguan module, read with config('modules.prayer.*').

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_PRAYER_ENABLED', true),

    // Weeks run Monday to Sunday in this timezone (PRD 4.6).
    'timezone' => 'Asia/Jakarta',

    // Requests a signed-in member may send per week (PRD 4.6).
    'member_weekly_limit' => 3,

    // Guest submissions per IP address per hour (a church WiFi is one
    // address), on top of the captcha, and tries with a mistake in them.
    'guest_hourly_limit' => 20,
    'guest_hourly_tries' => 100,

];
