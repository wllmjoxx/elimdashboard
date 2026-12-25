<?php

// Settings for the Statistik Pengunjung module, read with config('modules.analytics.*').

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_ANALYTICS_ENABLED', true),

];
