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

    // How many emails can be added to a team at once.
    'max_emails_per_batch' => 50,

];
