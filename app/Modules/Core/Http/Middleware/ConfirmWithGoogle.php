<?php

namespace App\Modules\Core\Http\Middleware;

use App\Modules\Core\Support\GoogleSignIn;
use Closure;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * For the most sensitive pages: the person signed in shows once more, with
 * Google, that it is them. Without Google keys on the server their password
 * is asked instead.
 */
class ConfirmWithGoogle
{
    public function __construct(private readonly RequirePassword $password) {}

    public function handle(Request $request, Closure $next): Response
    {
        if (! GoogleSignIn::enabled()) {
            return $this->password->handle($request, $next);
        }

        if (GoogleSignIn::isConfirmed($request)) {
            return $next($request);
        }

        if (! $request->isMethod('GET')) {
            return back()->with('status', 'Konfirmasi Google sudah berakhir. Muat ulang halaman ini.');
        }

        return Inertia::render('core/settings/google-confirm', [
            'back' => '/'.ltrim($request->path(), '/'),
            'email' => $request->user()?->email,
        ])->toResponse($request);
    }
}
