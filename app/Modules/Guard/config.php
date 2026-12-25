<?php

// Settings for the Penjaga Situs module, read with config('modules.guard.*').

return [

    // Feature flag: when false, files are not checked.
    'enabled' => (bool) env('MODULE_GUARD_ENABLED', true),

    // SHA-256 of every released file, written by deploy/package.php. Not
    // there on a laptop: nothing to compare with.
    'manifest' => 'integrity.json',

];
