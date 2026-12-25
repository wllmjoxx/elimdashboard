<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Support\GoogleSignIn;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * "Masuk dengan Google" for the website and, through the phone's browser,
 * for the app. Two-factor still follows for accounts that have it.
 */
class GoogleLoginController extends Controller
{
    /** Address that opens the app again (scheme in mobile/app.config.ts). */
    private const APP = 'ggpelim://masuk';

    private const MESSAGES = [
        'unknown' => 'Email Google ini belum terdaftar. Silakan daftar terlebih dahulu.',
        'pending' => 'Pendaftaran Anda masih menunggu persetujuan Admin. Kami akan mengabari lewat email.',
        'inactive' => 'Akun ini tidak aktif. Hubungi sekretariat GGP Elim.',
        'failed' => 'Masuk dengan Google tidak selesai. Silakan coba lagi.',
    ];

    public function __construct(private readonly GoogleSignIn $google) {}

    public function redirect(Request $request): RedirectResponse
    {
        abort_unless(GoogleSignIn::enabled(), 404);
        $challenge = $request->validate(['app' => ['nullable', 'string', 'regex:/^[A-Za-z0-9_-]{43}$/']])['app'] ?? null;

        if ($challenge === null && $request->user() !== null) {
            return to_route('dashboard');
        }

        return redirect()->away($this->google->start($request, $challenge));
    }

    public function callback(Request $request): RedirectResponse
    {
        abort_unless(GoogleSignIn::enabled(), 404);
        ['app' => $challenge, 'person' => $person] = $this->google->finish($request);
        $account = $person === null ? 'failed' : $this->google->account($person);

        if ($challenge !== null) {
            return redirect()->away(self::APP.'?'.http_build_query($account instanceof User
                ? ['google' => $this->google->handOver($account, $challenge)]
                : ['gagal' => $account]));
        }

        if (! $account instanceof User) {
            if ($account === 'unknown' && $person !== null) {
                // Saves typing; everything can still be changed there.
                return to_route('register')
                    ->with('google', ['name' => $person['name'], 'email' => $person['email']])
                    ->with('status', self::MESSAGES[$account]);
            }

            return to_route('login')->with('status', self::MESSAGES[$account]);
        }

        if ($account->two_factor_secret && $account->two_factor_confirmed_at) {
            $request->session()->put(['login.id' => $account->getKey(), 'login.remember' => false]);

            return to_route('two-factor.login');
        }

        Auth::login($account);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard', absolute: false));
    }
}
