<?php

namespace App\Modules\Core\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * "Masuk dengan Google" (OpenID Connect, code flow with PKCE). Google says
 * who someone is; whether they may come in is decided here, by the same
 * rules as an email code: only registered, active accounts.
 */
class GoogleSignIn
{
    private const SESSION = 'core.google';

    private const CONFIRMED = 'core.google.confirmed';

    /** Minutes a confirmation counts. */
    private const CONFIRMED_MINUTES = 15;

    /** Minutes the app has to trade its one-time code for a token. */
    private const HANDOVER_MINUTES = 2;

    public static function enabled(): bool
    {
        return filled(config('modules.core.google.client_id')) && filled(config('modules.core.google.client_secret'));
    }

    /**
     * Google's page to send the browser to.
     *
     * @param  string|null  $appChallenge  set when the app asked (see handOver)
     * @param  string|null  $confirmFor  page to go on to, when someone signed in only confirms it is them
     */
    public function start(Request $request, ?string $appChallenge = null, ?string $confirmFor = null): string
    {
        $keep = [
            'state' => Str::random(40),
            'nonce' => Str::random(40),
            'verifier' => Str::random(64),
            'app' => $appChallenge,
            'confirm' => $confirmFor === null ? null : ['user' => $request->user()?->getAuthIdentifier(), 'back' => $confirmFor],
            'at' => now()->getTimestamp(),
        ];
        $request->session()->put(self::SESSION, $keep);

        return 'https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query([
            'client_id' => config('modules.core.google.client_id'),
            'redirect_uri' => route('core.google.callback'),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $keep['state'],
            'nonce' => $keep['nonce'],
            'code_challenge' => self::challenge($keep['verifier']),
            'code_challenge_method' => 'S256',
            // Families share phones: always ask which account.
            'prompt' => 'select_account',
            ...($confirmFor === null ? [] : ['login_hint' => (string) $request->user()?->email]),
        ]);
    }

    /**
     * What Google sent back, checked. Null when it was cancelled, forged or
     * too old.
     *
     * @return array{app: string|null, confirm: array{user: int, back: string}|null, person: array{id: string, email: string, name: string}|null}
     */
    public function finish(Request $request): array
    {
        $keep = (array) $request->session()->pull(self::SESSION, []);
        $app = $keep['app'] ?? null;
        $confirm = $keep['confirm'] ?? null;
        $state = (string) $request->query('state');

        if (! isset($keep['state']) || $state === '' || ! hash_equals($keep['state'], $state)
            || now()->getTimestamp() - (int) $keep['at'] > 600 || ! is_string($request->query('code'))) {
            return ['app' => $app, 'confirm' => $confirm, 'person' => null];
        }

        try {
            $token = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
                'client_id' => config('modules.core.google.client_id'),
                'client_secret' => config('modules.core.google.client_secret'),
                'redirect_uri' => route('core.google.callback'),
                'grant_type' => 'authorization_code',
                'code' => $request->query('code'),
                'code_verifier' => $keep['verifier'],
            ])->throw()->json('id_token');
        } catch (Throwable $error) {
            // Without the answer's text: it can hold codes.
            report(new \RuntimeException('Google sign-in: token request failed ('.$error::class.', '.$error->getCode().')'));

            return ['app' => $app, 'confirm' => $confirm, 'person' => null];
        }

        return ['app' => $app, 'confirm' => $confirm, 'person' => $this->person($token, $keep['nonce'])];
    }

    /**
     * The id token comes straight from Google over TLS, so its signature
     * needs no check (OpenID Connect Core 3.1.3.7); its contents do.
     *
     * @return array{id: string, email: string, name: string}|null
     */
    private function person(mixed $token, string $nonce): ?array
    {
        $body = is_string($token) ? (explode('.', $token)[1] ?? '') : '';
        $claims = json_decode((string) base64_decode(strtr($body, '-_', '+/'), true), true);

        if (! is_array($claims)
            || ! in_array($claims['iss'] ?? null, ['https://accounts.google.com', 'accounts.google.com'], true)
            || ($claims['aud'] ?? null) !== config('modules.core.google.client_id')
            || (int) ($claims['exp'] ?? 0) < now()->getTimestamp()
            || ! hash_equals($nonce, (string) ($claims['nonce'] ?? ''))
            || blank($claims['sub'] ?? null)) {
            return null;
        }

        $email = Str::lower((string) ($claims['email'] ?? ''));

        // Google vouches for who owns the address only for Gmail and for
        // the domains it hosts. Any other address could have changed hands.
        $vouched = ($claims['email_verified'] ?? false) === true
            && (str_ends_with($email, '@gmail.com') || filled($claims['hd'] ?? null));

        return [
            'id' => (string) $claims['sub'],
            'email' => $vouched ? $email : '',
            'name' => mb_substr(trim((string) ($claims['name'] ?? '')), 0, 255),
        ];
    }

    /**
     * The account this person may use, or why not.
     *
     * @param  array{id: string, email: string, name: string}  $person
     * @return User|'unknown'|'pending'|'inactive'
     */
    public function account(array $person): User|string
    {
        $user = User::query()->where('google_id', $person['id'])->first()
            ?? ($person['email'] !== '' ? User::query()->where('email', $person['email'])->first() : null);

        // Linked to someone else's Google account already: not this one.
        if ($user === null || ($user->getAttribute('google_id') !== null && $user->getAttribute('google_id') !== $person['id'])) {
            return 'unknown';
        }

        $status = $user->getAttribute('status') ?? 'active';

        if ($status !== 'active') {
            return $status === 'pending' ? 'pending' : 'inactive';
        }

        $user->forceFill([
            'google_id' => $person['id'],
            'email_verified_at' => $user->email_verified_at ?? now(),
        ])->saveQuietly();

        return $user;
    }

    /**
     * A one-time code for the app. Another app could listen on the same
     * address on the phone, so the code only works together with the secret
     * whose hash the app gave at the start.
     */
    public function handOver(User $user, string $appChallenge): string
    {
        $code = Str::random(64);
        Cache::put($this->key($code), ['user_id' => $user->id, 'challenge' => $appChallenge], now()->addMinutes(self::HANDOVER_MINUTES));

        return $code;
    }

    public function redeem(string $code, string $verifier): ?User
    {
        $kept = Cache::pull($this->key($code));

        if (! is_array($kept) || ! hash_equals($kept['challenge'], self::challenge($verifier))) {
            return null;
        }

        $user = User::query()->find($kept['user_id']);

        return $user !== null && ($user->getAttribute('status') ?? 'active') === 'active' ? $user : null;
    }

    /**
     * Remembers that the person signed in is the owner of this Google
     * account; false when it is someone else's.
     *
     * @param  array{id: string, email: string, name: string}  $person
     */
    public function confirm(Request $request, array $person): bool
    {
        $user = $request->user();
        $own = $user instanceof User && ($user->getAttribute('google_id') !== null
            ? hash_equals((string) $user->getAttribute('google_id'), $person['id'])
            : $person['email'] !== '' && $person['email'] === Str::lower($user->email));

        if (! $own) {
            return false;
        }

        if ($user->getAttribute('google_id') === null && ! User::query()->where('google_id', $person['id'])->exists()) {
            $user->forceFill(['google_id' => $person['id']])->saveQuietly();
        }

        $request->session()->put(self::CONFIRMED, ['user' => $user->getAuthIdentifier(), 'at' => now()->getTimestamp()]);

        return true;
    }

    public static function isConfirmed(Request $request): bool
    {
        $kept = (array) $request->session()->get(self::CONFIRMED, []);

        return ($kept['user'] ?? null) === $request->user()?->getAuthIdentifier()
            && $request->user() !== null
            && now()->getTimestamp() - (int) ($kept['at'] ?? 0) < self::CONFIRMED_MINUTES * 60;
    }

    public static function challenge(string $verifier): string
    {
        return rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
    }

    private function key(string $code): string
    {
        return 'google-app:'.hash('sha256', $code);
    }
}
