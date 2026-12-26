<?php

namespace App\Modules\Guard\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Guard\Http\Middleware\AskVerification;
use App\Modules\Guard\Support\IpGuard;
use App\Modules\Guard\Support\Puzzle;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response as Page;
use Symfony\Component\HttpFoundation\Response;

/** The puzzle for visitors from a marked address. */
class VerifyController extends Controller
{
    private const RIGHT = 'guard.right';

    public function __construct(private readonly IpGuard $guard, private readonly Puzzle $puzzle) {}

    public function show(Request $request): Page|RedirectResponse
    {
        if (! $this->guard->asks($request, true)) {
            return redirect($request->session()->pull(AskVerification::BACK, '/'));
        }

        return Inertia::render('guard/auth/verify', [
            'puzzle' => fn () => $this->puzzle->make($request),
            'step' => $request->session()->get(self::RIGHT, 0) + 1,
            'steps' => $this->needed($request),
        ]);
    }

    public function store(Request $request): Response
    {
        if (! $this->guard->asks($request, true)) {
            return Inertia::location($request->session()->pull(AskVerification::BACK, '/'));
        }

        $data = $request->validate([
            'id' => ['required', 'string', 'max:40'],
            'points' => ['required', 'array', 'min:1', 'max:9'],
            'points.*' => ['array', 'size:2'],
            'points.*.*' => ['required', 'numeric', 'between:-50,500'],
        ]);
        $session = $request->session();

        if (! $this->puzzle->solves($request, $data['id'], $data['points'])) {
            RateLimiter::hit($this->misses($request), 600);
            $session->forget(self::RIGHT);

            throw ValidationException::withMessages(['points' => 'Belum tepat. Coba yang ini.']);
        }

        $right = $session->increment(self::RIGHT);

        if ($right < $this->needed($request)) {
            return back();
        }

        $session->forget(self::RIGHT);
        $this->guard->letThrough($request);

        return Inertia::location($session->pull(AskVerification::BACK, '/'));
    }

    /** After wrong answers from this address, luck is not enough. */
    private function needed(Request $request): int
    {
        return match (true) {
            RateLimiter::attempts($this->misses($request)) >= 10 => 3,
            RateLimiter::attempts($this->misses($request)) >= 3 => 2,
            default => 1,
        };
    }

    private function misses(Request $request): string
    {
        return 'guard:misses:'.IpGuard::key($request->ip());
    }
}
