<?php

// Settings for the Elim Presenter module, read with config('modules.presenter.*').
// Numbers the team may change (trial days, prices, ...) live in the database.

return [

    // Feature flag: when false, the module's routes and sidebar items are not
    // registered (its migrations still run).
    'enabled' => (bool) env('MODULE_PRESENTER_ENABLED', true),

    // Private key that signs licenses (base64 Ed25519 seed, made with
    // `php artisan presenter:make-key`). Only ever in the server's .env, never
    // in the repository. Empty: no license can be issued.
    'signing_key' => env('PRESENTER_SIGNING_KEY'),

    // Emailed confirmation codes.
    'code' => [
        'minutes' => 10,
        'max_attempts' => 5,
    ],

    // Branch licenses: length, and how early the PIC may renew.
    'branch_years' => 1,
    'renew_within_days' => 30,

];
