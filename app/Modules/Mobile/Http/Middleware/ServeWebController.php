<?php

namespace App\Modules\Mobile\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Lets the app call a web (admin) controller as an API, so the app and the
 * website share one set of rules: same policies, validation and actions.
 *
 * - A page (Inertia) answers with its props as JSON.
 * - A redirect after a save answers with the flashed message (and any other
 *   flashed data) as JSON.
 * - Validation errors are JSON 422 as for every API request.
 *
 * Runs with StartMemorySession, so nothing is stored between requests.
 */
class ServeWebController
{
    /** Props every page gets from the website layout; not needed in the app. */
    private const SHARED = ['errors', 'notice', 'systemSettings', 'googleSignIn', 'site', 'auth', 'navigation', 'name', 'sidebarOpen', 'portals', 'portal', 'ziggy'];

    public function handle(Request $request, Closure $next): Response
    {
        $request->headers->set('X-Inertia', 'true');

        $response = $next($request);

        if ($response instanceof JsonResponse && $response->headers->get('X-Inertia') === 'true') {
            $page = $response->getData(true);

            return new JsonResponse(array_diff_key($page['props'] ?? [], array_flip(self::SHARED)));
        }

        if ($response instanceof RedirectResponse && $request->hasSession()) {
            $session = $request->session();
            $flashed = [];

            foreach ((array) $session->get('_flash.new', []) as $key) {
                $flashed[$key] = $session->get($key);
            }

            $message = $flashed['status'] ?? null;
            unset($flashed['status'], $flashed['errors']);

            return new JsonResponse(['message' => $message, ...$flashed]);
        }

        return $response;
    }
}
