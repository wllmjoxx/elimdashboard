<?php

namespace App\Modules\Teams\Http\Middleware;

use App\Modules\Teams\Support\Portals;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * After sign-in, people with more than one portal (Jemaat, Pelayanan, Staf)
 * pick one before the dashboard; the Pelayanan portal has its own home.
 */
class ChoosePortal
{
    public function __construct(private readonly Portals $portals) {}

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || ! $request->hasSession()) {
            return $next($request);
        }

        $chosen = $request->session()->get(Portals::SESSION_KEY);
        $current = $this->portals->current($request);

        if ($chosen !== null && $current === null) {
            // Access changed since the choice (e.g. removed from every team).
            $request->session()->forget(Portals::SESSION_KEY);
        }

        if ($request->isMethod('GET') && $request->routeIs('dashboard')) {
            if ($current === null && count($this->portals->keys($user)) > 1) {
                return redirect()->route('teams.portal');
            }

            if ($current === Portals::SERVICE) {
                return redirect()->route('teams.home');
            }
        }

        return $next($request);
    }
}
