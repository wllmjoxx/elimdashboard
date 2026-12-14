<?php

namespace App\Modules\Mobile\Support;

use App\Modules\Core\Http\Middleware\ScopeToCurrentChurch;
use App\Modules\Mobile\Http\Middleware\RequireMobileUser;
use App\Modules\Mobile\Http\Middleware\UseMobileGuard;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Support\Facades\Route;

/**
 * Lets another module serve its own endpoints to the app under /api/v1 with
 * the same token sign-in, branch scoping and rate limit as this module.
 */
final class MobileApi
{
    /**
     * Mounts a routes file for signed-in app users. Route names get the
     * given prefix, which must start with the calling module's key.
     */
    public static function routes(string $file, string $namePrefix): void
    {
        if (! (bool) config('modules.mobile.enabled', false) || app()->routesAreCached()) {
            return;
        }

        Route::prefix('api/v1')
            ->name($namePrefix)
            ->middleware([UseMobileGuard::class, ScopeToCurrentChurch::class, 'throttle:mobile-api', SubstituteBindings::class, RequireMobileUser::class])
            ->group($file);
    }
}
