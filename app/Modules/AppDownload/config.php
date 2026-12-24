<?php

// Settings for the Aplikasi HP module, read with config('modules.app-download.*').

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_APP_DOWNLOAD_ENABLED', true),

    // Largest APK Admin may upload, in MB. PHP's upload_max_filesize and
    // post_max_size (cPanel › Select PHP Version › Options) must allow it.
    'max_mb' => (int) env('APP_DOWNLOAD_MAX_MB', 200),

];
