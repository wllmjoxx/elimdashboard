<?php

namespace App\Modules\Guard\Http\Middleware;

use App\Modules\Guard\Support\IpGuard;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\HttpException;

/** Nothing opens for an address an admin has closed: site, app, all. */
class TurnAway
{
    /** On the request, so the refusal is not logged as one more attack. */
    public const MARK = 'guard.turned-away';

    public function __construct(private readonly IpGuard $guard) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->guard->isBlocked($request->ip())) {
            return $next($request);
        }

        $request->attributes->set(self::MARK, true);
        $text = 'Jaringan ini sedang diblokir. Hubungi pengurus gereja.';

        return $request->is('api/*') || $request->expectsJson()
            ? response()->json(['message' => $text], 403)
            : response()->view('errors.403', ['exception' => new HttpException(403, $text)], 403);
    }
}
