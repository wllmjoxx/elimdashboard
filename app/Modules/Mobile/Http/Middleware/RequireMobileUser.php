<?php

namespace App\Modules\Mobile\Http\Middleware;

use App\Modules\Mobile\Support\MobileTokens;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * 401 unless the request carries a valid app token (a web session does not
 * count on /api/v1).
 */
class RequireMobileUser
{
    public function __construct(private readonly MobileTokens $tokens) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! $this->tokens->user($request)) {
            throw new AuthenticationException('Sesi Anda berakhir. Silakan masuk kembali.');
        }

        return $next($request);
    }
}
