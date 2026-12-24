<?php

namespace App\Modules\Mobile\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Session\Middleware\StartSession;
use Symfony\Component\HttpFoundation\Response;

/**
 * A session that lives only for this request, for web controllers served
 * to the app: they may flash a message, but nothing is stored and no cookie
 * is sent.
 */
class StartMemorySession extends StartSession
{
    public function handle($request, Closure $next): Response
    {
        $this->manager->setDefaultDriver('array');

        return parent::handle($request, $next);
    }

    /**
     * @param  Request  $request
     */
    protected function addCookieToResponse(Response $response, $session): void {}
}
