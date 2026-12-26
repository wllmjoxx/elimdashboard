<?php

namespace App\Modules\Guard\Http\Middleware;

use App\Modules\Guard\Support\IpGuard;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/** Sends visitors from a marked address to the puzzle, once. */
class AskVerification
{
    public const BACK = 'guard.back';

    public function __construct(private readonly IpGuard $guard) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->routeIs('guard.verify.*') || ! $this->guard->asks($request, $request->routeIs(config('modules.guard.ip.sign_in_routes')))) {
            return $next($request);
        }

        if ($request->expectsJson() && ! $request->hasHeader('X-Inertia')) {
            return response()->json(['message' => 'Muat ulang halaman ini untuk verifikasi.'], 428);
        }

        // Only the path: the way back never leaves this site.
        $back = $request->isMethodSafe() ? $request->getRequestUri() : (string) parse_url(url()->previous(), PHP_URL_PATH);
        $request->session()->put(self::BACK, '/'.ltrim($back, '/\\'));

        return $request->hasHeader('X-Inertia')
            ? Inertia::location(route('guard.verify.show'))
            : redirect()->route('guard.verify.show');
    }
}
