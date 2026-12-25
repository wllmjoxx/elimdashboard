<?php

// Settings for the Statistik Pengunjung module, read with config('modules.analytics.*').

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_ANALYTICS_ENABLED', true),

    'timezone' => 'Asia/Jakarta',

    // Seconds without a sign of life after which a visitor is no longer online.
    'online_seconds' => 75,

    // Minutes of silence after which the next page starts a new visit.
    'visit_minutes' => 30,

    // Names are taken off a visit after this many days, the visit itself is
    // removed after the second.
    'name_days' => 30,
    'retention_days' => 400,

    // City database (DB-IP City Lite, CC BY 4.0): analytics:update-geo gets it.
    'geo_file' => storage_path('app/geo/city.mmdb'),
    'geo_url' => 'https://download.db-ip.com/free/dbip-city-lite-%s.mmdb.gz',

];
