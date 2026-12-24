<?php

namespace App\Modules\AppDownload\Support;

use App\Modules\AppDownload\Models\AppRelease;

/**
 * What the app's version check uses (GET /api/v1/config): the uploaded APK
 * is the latest version, a "required" upload is also the minimum, and the
 * Android update button opens the APK download.
 */
class AppVersions
{
    /**
     * @param  array{minVersion: string, latestVersion: string, storeUrls: array{android: ?string, ios: ?string}}  $fallback
     * @return array{minVersion: string, latestVersion: string, storeUrls: array{android: ?string, ios: ?string}}
     */
    public static function apply(array $fallback): array
    {
        if (! config('modules.app-download.enabled', true)) {
            return $fallback;
        }

        $release = AppRelease::current();

        if (! $release) {
            return $fallback;
        }

        $newer = fn (string $a, string $b) => version_compare($a, $b, '>') ? $a : $b;

        return [
            'minVersion' => $release->required ? $newer($release->version, $fallback['minVersion']) : $fallback['minVersion'],
            'latestVersion' => $newer($release->version, $fallback['latestVersion']),
            'storeUrls' => [
                'android' => $fallback['storeUrls']['android'] ?: route('app-download.public.download'),
                'ios' => $fallback['storeUrls']['ios'],
            ],
        ];
    }
}
