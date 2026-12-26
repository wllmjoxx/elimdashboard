<?php

namespace App\Modules\Guard\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Guard\Models\GuardedIp;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Many people can share one address (the church's WiFi, a mobile network),
 * so an address that attacks is marked, not closed: visitors without an
 * account solve a puzzle once and their device is free for a day. Closing an
 * address is left to an admin.
 */
class IpGuard
{
    /** Cookie of a device that solved the puzzle. */
    public const PASS = 'guard_pass';

    private const LIST = 'guard.ips';

    /** One connection: an IPv6 home has endless addresses in one /64. */
    public static function key(?string $ip): string
    {
        $bytes = @inet_pton((string) $ip);

        if ($bytes === false) {
            return '';
        }

        if (strlen($bytes) === 4) {
            return (string) $ip;
        }

        // An IPv4 address written as IPv6.
        if (str_starts_with($bytes, str_repeat("\0", 10)."\xff\xff")) {
            return (string) inet_ntop(substr($bytes, 12));
        }

        return inet_ntop(substr($bytes, 0, 8).str_repeat("\0", 8)).'/64';
    }

    /**
     * What holds for an address now, or null. Read on every request, so it
     * comes from the cache.
     *
     * @return array{state: string, scope: string, until: int|null}|null
     */
    public function standing(?string $ip): ?array
    {
        $list = rescue(fn () => Cache::remember(self::LIST, 3600, fn () => GuardedIp::query()->active()->get()
            ->mapWithKeys(fn (GuardedIp $item) => [$item->ip => ['state' => $item->state, 'scope' => $item->scope, 'until' => $item->until?->getTimestamp()]])
            ->all()), [], false);
        $found = $list[self::key($ip)] ?? null;

        return $found !== null && ($found['until'] === null || $found['until'] > now()->getTimestamp()) ? $found : null;
    }

    /** Does this visitor have to solve the puzzle before going on? */
    public function asks(Request $request, bool $signingIn = false): bool
    {
        $standing = $this->standing($request->ip());

        return $standing !== null
            && $standing['state'] === 'verify'
            && ($standing['scope'] === 'all' || $signingIn)
            && $request->user() === null
            && ! $this->hasPass($request);
    }

    public function isBlocked(?string $ip): bool
    {
        return ($this->standing($ip)['state'] ?? null) === 'blocked';
    }

    /** Someone looked for a way in. */
    public function probed(Request $request): void
    {
        $key = self::key($request->ip());

        if ($key === '') {
            return;
        }

        // A device that was let through and goes on attacking loses that.
        if ($pass = $this->passId($request)) {
            Cache::forget("guard.pass.{$pass}");
        }

        if (RateLimiter::hit("guard:probe:{$key}", config('modules.guard.ip.window') * 60) >= config('modules.guard.ip.probes')) {
            $this->mark($key, 'all');
        }
    }

    /** A failed sign-in: trying many accounts is guessing, one is a typo. */
    public function failedSignIn(?string $ip, string $email): void
    {
        $key = self::key($ip);

        if ($key === '') {
            return;
        }

        $name = "guard:accounts:{$key}";
        $accounts = array_values(array_unique([...Cache::get($name, []), substr(sha1(Str::lower(trim($email))), 0, 12)]));
        Cache::put($name, array_slice($accounts, -50), config('modules.guard.ip.window') * 60);

        if (count($accounts) >= config('modules.guard.ip.accounts')) {
            Cache::forget($name);
            $this->mark($key, 'login');
        }
    }

    private function mark(string $key, string $scope): void
    {
        // A flood must not wear out the database.
        if (! RateLimiter::attempt("guard:mark:{$key}", 20, fn () => true, 60)) {
            return;
        }

        $item = GuardedIp::query()->where('ip', $key)->first() ?? new GuardedIp(['ip' => $key]);

        if ($item->exists && $item->isActive() && $item->state !== 'verify') {
            return;
        }

        if ($item->exists && $item->isActive()) {
            $item->hits++;
            $wider = $scope === 'all' && $item->scope === 'login';

            if ($wider) {
                $item->scope = 'all';
            }

            $item->save();

            if ($wider) {
                $this->forget();
            }

            return;
        }

        // Again within a week: longer each time.
        $steps = config('modules.guard.ip.minutes');
        $again = $item->exists && $item->state === 'verify' && $item->until?->isAfter(now()->subWeek());
        $strikes = $again ? min($item->strikes + 1, count($steps)) : 1;
        $item->fill([
            'state' => 'verify',
            'scope' => $scope,
            'label' => null,
            'hits' => $scope === 'all' ? config('modules.guard.ip.probes') : config('modules.guard.ip.accounts'),
            'strikes' => $strikes,
            'until' => now()->addMinutes($steps[$strikes - 1]),
            'user_id' => null,
        ])->save();
        $this->forget();
    }

    public function block(string $ip, User $by, ?string $label = null): void
    {
        $this->set($ip, 'blocked', $by, $label, now()->addMinutes(config('modules.guard.ip.blocked_minutes')));
        AuditLog::record('guard.ip.blocked', null, ['label' => self::key($ip)]);
    }

    public function trust(string $ip, User $by, ?string $label = null): void
    {
        $this->set($ip, 'safe', $by, $label, null);
        AuditLog::record('guard.ip.trusted', null, ['label' => self::key($ip)]);
    }

    public function release(GuardedIp $item): void
    {
        $item->delete();
        RateLimiter::clear("guard:probe:{$item->ip}");
        $this->forget();
        AuditLog::record('guard.ip.released', null, ['label' => $item->ip]);
    }

    private function set(string $ip, string $state, User $by, ?string $label, mixed $until): void
    {
        GuardedIp::query()->updateOrCreate(['ip' => self::key($ip)], [
            'state' => $state, 'scope' => 'all', 'label' => $label, 'strikes' => 0, 'until' => $until, 'user_id' => $by->id,
        ]);
        $this->forget();
    }

    private function forget(): void
    {
        Cache::forget(self::LIST);
    }

    /** Lets this device through for a day, on this address only. */
    public function letThrough(Request $request): void
    {
        $id = Str::random(40);
        $minutes = config('modules.guard.ip.pass_minutes');
        Cache::put("guard.pass.{$id}", self::key($request->ip()), $minutes * 60);
        Cookie::queue(Cookie::make(self::PASS, $id, $minutes, secure: $request->isSecure(), httpOnly: true, sameSite: 'lax'));
    }

    private function hasPass(Request $request): bool
    {
        $id = $this->passId($request);

        return $id !== null && Cache::get("guard.pass.{$id}") === self::key($request->ip());
    }

    private function passId(Request $request): ?string
    {
        $id = $request->cookies->get(self::PASS);

        return is_string($id) && preg_match('/^[A-Za-z0-9]{40}$/', $id) === 1 ? $id : null;
    }

    /**
     * For Riwayat Aktivitas › Keamanan.
     *
     * @return array<string, mixed>
     */
    public function panel(Request $request): array
    {
        $items = GuardedIp::query()->active()->with('user:id,name')->latest('updated_at')->limit(100)->get();
        $row = fn (GuardedIp $item) => [
            'id' => $item->id,
            'ip' => $item->ip,
            'state' => $item->state,
            'scope' => $item->scope,
            'label' => $item->label,
            'hits' => $item->hits,
            'until' => $item->until?->toIso8601String(),
            'by' => $item->user?->name,
        ];

        return [
            'current' => self::key($request->ip()),
            'marked' => $items->where('state', '!=', 'safe')->map($row)->values(),
            'safe' => $items->where('state', 'safe')->map($row)->values(),
        ];
    }
}
