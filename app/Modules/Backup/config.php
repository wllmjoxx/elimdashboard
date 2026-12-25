<?php

// Settings for the Cadangan Database module, read with config('modules.backup.*').

return [

    // Feature flag: when false, nothing is backed up.
    'enabled' => (bool) env('MODULE_BACKUP_ENABLED', true),

    // Opens the ZIP. Without it no backup is made: the copy holds personal
    // data and must never lie around readable.
    'password' => env('BACKUP_PASSWORD'),

    // Where the copy is sent; several addresses are separated by commas.
    'email' => env('BACKUP_EMAIL'),

    // Larger copies stay on the server and the email says so. Gmail takes
    // 25 MB, of which encoding uses a quarter.
    'max_mail_mb' => (int) env('BACKUP_MAX_MAIL_MB', 17),

    // Copies kept on the server: 12 is three days.
    'keep' => (int) env('BACKUP_KEEP', 12),

    // Only the structure of these is kept: sign-ins, codes and tokens that
    // must not come back to life, and data that is only temporary.
    'without_rows' => [
        'cache', 'cache_locks', 'sessions', 'jobs', 'job_batches', 'failed_jobs',
        'login_otps', 'password_reset_tokens', 'mobile_tokens', 'analytics_views',
    ],

];
