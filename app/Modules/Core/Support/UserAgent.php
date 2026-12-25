<?php

namespace App\Modules\Core\Support;

/**
 * Reads the kind of device, browser and system from a User-Agent header.
 * The header is written by the visitor, so it is a hint and never proof.
 */
class UserAgent
{
    /**
     * @return array{device: 'mobile'|'tablet'|'desktop', browser: string, os: string}
     */
    public static function parse(?string $agent): array
    {
        $agent = (string) $agent;

        $os = match (true) {
            (bool) preg_match('/iPhone|iPod/', $agent) => 'iOS',
            str_contains($agent, 'iPad') => 'iPadOS',
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'CrOS') => 'ChromeOS',
            str_contains($agent, 'Mac OS X') => 'macOS',
            str_contains($agent, 'Linux') => 'Linux',
            default => 'Lainnya',
        };

        // Order matters: most browsers also name Chrome or Safari.
        $browser = match (true) {
            (bool) preg_match('/okhttp|Expo|CFNetwork/', $agent) => 'Aplikasi HP',
            str_contains($agent, 'Instagram') => 'Instagram',
            (bool) preg_match('/FBAN|FBAV/', $agent) => 'Facebook',
            (bool) preg_match('/Edg(e|A|iOS)?\//', $agent) => 'Edge',
            (bool) preg_match('/OPR\/|Opera/', $agent) => 'Opera',
            str_contains($agent, 'SamsungBrowser') => 'Samsung Internet',
            (bool) preg_match('/Firefox|FxiOS/', $agent) => 'Firefox',
            (bool) preg_match('/Chrome|CriOS/', $agent) => 'Chrome',
            str_contains($agent, 'Safari') => 'Safari',
            default => 'Lainnya',
        };

        $device = match (true) {
            $os === 'iPadOS', $os === 'Android' && ! str_contains($agent, 'Mobile') && $browser !== 'Aplikasi HP' => 'tablet',
            $os === 'iOS', $os === 'Android', $browser === 'Aplikasi HP' => 'mobile',
            default => 'desktop',
        };

        return ['device' => $device, 'browser' => $browser, 'os' => $os];
    }

    /** "Chrome di Android", or null without a header. */
    public static function describe(?string $agent): ?string
    {
        if (blank($agent)) {
            return null;
        }

        ['browser' => $browser, 'os' => $os] = self::parse($agent);

        return $browser === 'Lainnya' && $os === 'Lainnya' ? mb_substr((string) $agent, 0, 60) : "{$browser} di {$os}";
    }

    public static function isBot(?string $agent): bool
    {
        return blank($agent) || (bool) preg_match('/bot|crawl|spider|slurp|headless|preview|facebookexternalhit|curl|wget|python|lighthouse/i', (string) $agent);
    }
}
