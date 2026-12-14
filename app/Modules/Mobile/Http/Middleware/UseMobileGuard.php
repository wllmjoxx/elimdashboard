<?php

namespace App\Modules\Mobile\Http\Middleware;

use App\Modules\Mobile\Support\MobileTokens;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signs every /api/v1 request in as the account behind its bearer token, on
 * the app's default guard. Branch scoping (CurrentChurch), policies, roles
 * (spatie keys them to the default guard) and FormRequests then see the
 * app's account exactly like a web session. Runs before branch scoping and
 * route binding.
 */
class UseMobileGuard
{
    public function __construct(private readonly MobileTokens $tokens) {}

    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard();

        // Nothing carries over from a previous request (long-running
        // workers, tests).
        if (method_exists($guard, 'forgetUser')) {
            $guard->forgetUser();
        }

        if ($user = $this->tokens->user($request)) {
            $guard->setUser($user);
        }

        return $next($request);
    }
}
