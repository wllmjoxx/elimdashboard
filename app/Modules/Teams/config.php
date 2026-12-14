<?php

// Settings for the Tim Pelayan module, read with config('modules.teams.*').

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_TEAMS_ENABLED', true),

    // Defaults for a new team. Each team can change them in its settings.
    'defaults' => [
        // What Pengurus may do until the Ketua changes it.
        'officer_abilities' => ['members', 'schedule', 'leave', 'swaps', 'attendance'],
    ],

    // How long the "Gabung tim" link in an invitation email works, in days.
    'invite_link_days' => 14,

    // One invitation email per person per this many minutes (the first one
    // counts too), so "Kirim ulang" cannot flood an inbox.
    'invite_resend_minutes' => 60,

    // How many emails can be added to a team at once.
    'max_emails_per_batch' => 50,

    // Rate limits for the Pelayanan pages and app (per user, or per IP).
    // "service": every page; writes are counted apart and stricter.
    // "service-mail": actions that send email or push to others.
    // "service-upload": Excel uploads.
    'rate_limits' => [
        'reads_per_minute' => 120,
        'writes_per_minute' => 30,
        'mail_per_minute' => 10,
        'mail_per_day' => 200,
        'uploads_per_minute' => 5,
    ],

];
