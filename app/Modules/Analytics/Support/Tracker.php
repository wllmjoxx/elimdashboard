<?php

namespace App\Modules\Analytics\Support;

use App\Models\User;
use App\Modules\Core\Support\UserAgent;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Throwable;

/**
 * Turns "I opened this page" and "I am still here" into visits. Nothing is
 * stored on the visitor's device, and their IP address is not kept: it only
 * goes into a one-way code that changes every month.
 *
 * The query builder is used on purpose: visits are not "changes" for
 * Riwayat Aktivitas.
 */
class Tracker
{
    /** Longest time one sign of life can add, in seconds. */
    private const STEP = 45;

    /** New visits one address can start in an hour. */
    private const NEW_PER_HOUR = 600;

    /** Pages one visit can open, so nobody fills the table by script. */
    private const MAX_VIEWS = 300;

    public function __construct(private readonly Geo $geo) {}

    /**
     * @param  array<string, mixed>  $data  validated by the controller
     */
    public function record(Request $request, array $data, ?User $user, bool $app = false): void
    {
        if (UserAgent::isBot($request->userAgent()) && ! $app) {
            return;
        }

        $page = $app ? $this->screen($data) : $this->page($data);

        if ($page === null) {
            return;
        }

        [$path, $title] = $page;
        $now = now();
        $visitor = $this->visitor($request, $data, $user);
        $recent = fn (string $visitor) => DB::table('analytics_visits')
            ->where('visitor', $visitor)
            ->where('last_seen_at', '>=', $now->copy()->subMinutes((int) config('modules.analytics.visit_minutes')))
            ->orderByDesc('id');
        // Someone who signs in goes on with the visit they started as a guest.
        $visit = $recent($visitor)->first()
            ?? ($user !== null ? $recent($this->visitor($request, $data, null))->whereNull('user_id')->first() : null);

        if ($visit === null) {
            // Enough for a full church on one WiFi, too few to flood the table.
            if (! RateLimiter::attempt('analytics:new:'.sha1((string) $request->ip()), self::NEW_PER_HOUR, fn () => true, 3600)) {
                return;
            }

            $visitId = DB::table('analytics_visits')->insertGetId([
                'visitor' => $visitor,
                'user_id' => $user?->id,
                'started_at' => $now,
                'last_seen_at' => $now,
                'views' => 1,
                'page' => $path,
                'page_title' => $title,
                'source' => $app ? 'Aplikasi HP' : $this->source($request, $data['referrer'] ?? null),
                ...$this->device($request, $data, $app),
                ...$this->geo->locate($request->ip()),
            ]);
            $this->addView($visitId, $path, $title);

            return;
        }

        $opened = ($data['event'] ?? null) === 'view' && $visit->views < self::MAX_VIEWS;
        // Time counts only between two signs of life close together, so a
        // phone put away for ten minutes adds nothing.
        $gap = max(0, $now->getTimestamp() - strtotime((string) $visit->last_seen_at.' UTC'));
        $seconds = $gap <= self::STEP ? $gap : 0;

        if ($seconds > 0) {
            $last = DB::table('analytics_views')->where('visit_id', $visit->id)->max('id');
            DB::table('analytics_views')->where('id', $last)->increment('seconds', $seconds);
        }

        DB::table('analytics_visits')->where('id', $visit->id)->update([
            'last_seen_at' => $now,
            'seconds' => $visit->seconds + $seconds,
            'visitor' => $visitor,
            'user_id' => $user->id ?? $visit->user_id,
            'page' => $path,
            'page_title' => $title ?? ($path === $visit->page ? $visit->page_title : null),
            'views' => $visit->views + ($opened ? 1 : 0),
        ]);

        if ($opened) {
            $this->addView($visit->id, $path, $title);
        }
    }

    private function addView(int $visitId, string $path, ?string $title): void
    {
        DB::table('analytics_views')->insert(['visit_id' => $visitId, 'page' => $path, 'page_title' => $title, 'viewed_at' => now()]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function visitor(Request $request, array $data, ?User $user): string
    {
        $parts = [
            now()->format('Y-m'),
            $user !== null ? "user:{$user->id}" : $request->ip(),
            $request->userAgent(),
            // Tells phones of one kind on the church's WiFi apart a little.
            $data['screen'] ?? '',
            $data['language'] ?? '',
            $data['model'] ?? '',
        ];

        return substr(hash_hmac('sha256', implode('|', $parts), (string) config('app.key')), 0, 32);
    }

    /**
     * A page of this site, or null. Addresses with an id, a code or a
     * signature in them are kept as their pattern ("/admin/members/{user}"),
     * and only public pages keep their title.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: string, 1: string|null}|null
     */
    private function page(array $data): ?array
    {
        $path = '/'.ltrim((string) parse_url((string) ($data['path'] ?? ''), PHP_URL_PATH), '/');

        try {
            $route = app('router')->getRoutes()->match(Request::create($path));
        } catch (Throwable) {
            return null;
        }

        /** @var Route $route */
        $private = in_array('auth', $route->gatherMiddleware(), true);
        $named = $route->parameterNames() !== [] && ($private || $route->parameterNames() !== ['slug']);
        $title = trim((string) ($data['title'] ?? ''));

        return [
            mb_substr($named ? '/'.ltrim($route->uri(), '/') : $path, 0, 200),
            $private || $named || $title === '' ? null : Str::limit(preg_replace('/\s+[-|·]\s+[^-|·]+$/u', '', $title) ?: $title, 190),
        ];
    }

    /**
     * A screen of the app, named by its place in the app without ids.
     *
     * @param  array<string, mixed>  $data
     * @return array{0: string, 1: string|null}|null
     */
    private function screen(array $data): ?array
    {
        $path = (string) ($data['path'] ?? '');

        return preg_match('#^/[a-z0-9/_\[\]-]{0,120}$#i', $path) === 1 ? ['app:'.$path, null] : null;
    }

    private function source(Request $request, ?string $referrer): string
    {
        $host = strtolower((string) parse_url((string) $referrer, PHP_URL_HOST));

        if ($host === '' || $host === strtolower($request->getHost())) {
            return 'Langsung';
        }

        foreach ([
            'google.' => 'Google', 'bing.' => 'Bing', 'instagram.' => 'Instagram', 'facebook.' => 'Facebook', 'fb.' => 'Facebook',
            'youtube.' => 'YouTube', 'youtu.be' => 'YouTube', 'whatsapp.' => 'WhatsApp', 'wa.me' => 'WhatsApp', 'tiktok.' => 'TikTok',
            't.co' => 'X', 'twitter.' => 'X', 'x.com' => 'X', 'duckduckgo.' => 'DuckDuckGo', 'yahoo.' => 'Yahoo',
        ] as $part => $name) {
            if (str_starts_with($host, $part) || str_contains($host, ".{$part}")) {
                return $name;
            }
        }

        return mb_substr((string) preg_replace('/^www\./', '', $host), 0, 80);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, string|null>
     */
    private function device(Request $request, array $data, bool $app): array
    {
        $agent = UserAgent::parse($request->userAgent());
        $text = fn (string $key, int $max): ?string => filled($data[$key] ?? null) ? mb_substr((string) $data[$key], 0, $max) : null;

        return [
            'channel' => $app ? 'app' : 'web',
            'app_version' => $app ? $text('version', 20) : null,
            'device' => $app ? 'mobile' : $agent['device'],
            'model' => $text('model', 80) ?? match ($agent['os']) {
                'iOS' => 'iPhone',
                'iPadOS' => 'iPad',
                default => null,
            },
            'os' => $text('os', 40) ?? $agent['os'],
            'browser' => $app ? 'Aplikasi HP' : $agent['browser'],
            'screen' => $text('screen', 20),
            'language' => $text('language', 20),
            'timezone' => $text('timezone', 60),
            'network' => $text('network', 20),
        ];
    }
}
