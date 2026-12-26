<?php

// Settings for the Penjaga Situs module, read with config('modules.guard.*').

return [

    // Feature flag: when false, files are not checked.
    'enabled' => (bool) env('MODULE_GUARD_ENABLED', true),

    // SHA-256 of every released file, written by deploy/package.php. Not
    // there on a laptop: nothing to compare with.
    'manifest' => 'integrity.json',

    // Addresses that attack are marked: visitors without an account solve a
    // puzzle first (Support/IpGuard.php).
    'ip' => [
        // Minutes in which the tries below count together.
        'window' => 10,
        // Break-in paths asked for before an address is marked.
        'probes' => 3,
        // Different accounts with a failed sign-in: only the sign-in pages.
        'accounts' => 10,
        // How long, the first, second and next time within a week.
        'minutes' => [30, 360, 1440],
        // A device that solved the puzzle is free this long.
        'pass_minutes' => 1440,
        // Closed by an admin.
        'blocked_minutes' => 1440,
        'sign_in_routes' => ['login', 'login.*', 'core.otp.*', 'core.google.redirect', 'register', 'register.*', 'password.request', 'password.email', 'passkey.login', 'passkey.login-options', 'two-factor.login', 'two-factor.login.*'],
    ],

];
