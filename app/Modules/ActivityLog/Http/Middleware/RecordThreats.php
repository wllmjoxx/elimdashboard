<?php

namespace App\Modules\ActivityLog\Http\Middleware;

use App\Models\User;
use App\Modules\ActivityLog\Events\ProbeSeen;
use App\Modules\ActivityLog\Support\Recorder;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Notes requests that look like an attack: known break-in paths, too many
 * requests, and pages the visitor has no right to. Runs for every request,
 * also those without a route. It only records and tells (ProbeSeen); what
 * follows from it is up to Penjaga Situs.
 */
class RecordThreats
{
    public function __construct(private readonly Recorder $recorder) {}

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $status = $response->getStatusCode();

        // Only refused or failed requests, so a real page is never listed.
        $action = match (true) {
            $status >= 400 && $this->isProbe($request) => 'security.probe',
            $status === 429 => 'security.throttled',
            $status === 403 => 'security.forbidden',
            default => null,
        };

        // Closed by an admin (Penjaga Situs): known already.
        if ($action !== null && $request->attributes->has('guard.turned-away')) {
            return $response;
        }

        if ($action === 'security.probe') {
            event(new ProbeSeen($request));
        }

        if ($action !== null) {
            $user = rescue(fn () => auth()->user(), report: false);
            $this->recorder->security($action, $user instanceof User ? $user : null, [
                'method' => $request->method(),
                'path' => $this->clean($action === 'security.probe' ? $this->target($request) : $this->page($request)),
            ]);
        }

        return $response;
    }

    private function isProbe(Request $request): bool
    {
        $target = $this->target($request);

        foreach (config('modules.activity-log.probes') as $pattern) {
            if (preg_match($pattern, $target)) {
                return true;
            }
        }

        return false;
    }

    private function target(Request $request): string
    {
        return urldecode($request->getRequestUri());
    }

    /**
     * The address without its values, e.g. "/reset-password/{token}": some of
     * them are secrets.
     */
    private function page(Request $request): string
    {
        return '/'.ltrim($request->route()?->uri() ?? $request->path(), '/');
    }

    /** Valid text of limited length: the address is written by the attacker. */
    private function clean(string $path): string
    {
        return mb_substr((string) preg_replace('/[\x00-\x1F\x7F]/', '', mb_scrub($path)), 0, 200);
    }
}
