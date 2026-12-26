<?php

namespace App\Modules\Core\Support;

use App\Models\User;
use App\Modules\Core\Models\Church;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

/**
 * Logo and tab icon of the branch a page belongs to: the signed-in user's
 * branch, otherwise the default branch for visitors. Null means "use the
 * built-in flame mark and the files in public/".
 */
final class Branding
{
    /**
     * @return array{logoUrl: string|null, faviconUrl: string|null, logoAdaptive: bool}
     */
    public static function for(?User $user): array
    {
        $church = self::church($user);

        return [
            'logoUrl' => self::url($church, $church?->logo),
            'faviconUrl' => self::url($church, $church?->favicon),
            'logoAdaptive' => (bool) ($church->logo_adaptive ?? true),
        ];
    }

    /**
     * Is the logo mostly white? Then it needs a dark ground where the page
     * cannot change its colours, as in emails and in the app.
     */
    public static function logoIsLight(?User $user = null): bool
    {
        $church = self::church($user);
        $path = $church?->logo;

        if (blank($path)) {
            return false;
        }

        return (bool) Cache::remember('core.logo-light.'.md5($path), now()->addMonth(), fn () => rescue(function () use ($path): bool {
            $image = imagecreatefromstring((string) Storage::disk(config('modules.core.branding.disk'))->get($path));

            if ($image === false) {
                return false;
            }

            imagepalettetotruecolor($image);
            $light = $solid = 0;

            // A coarse grid is enough to tell white from dark.
            for ($x = 0, $w = imagesx($image); $x < $w; $x += max(1, intdiv($w, 60))) {
                for ($y = 0, $h = imagesy($image); $y < $h; $y += max(1, intdiv($h, 60))) {
                    $color = imagecolorsforindex($image, (int) imagecolorat($image, $x, $y));

                    if ($color['alpha'] < 64) {
                        $solid++;
                        $light += 0.299 * $color['red'] + 0.587 * $color['green'] + 0.114 * $color['blue'] > 200 ? 1 : 0;
                    }
                }
            }

            return $solid > 0 && $light / $solid > 0.5;
        }, false, false));
    }

    /**
     * The logo for a light and for a dark page, as pictures of their own for
     * the app: white parts turned dark, and dark parts turned white, as the
     * website does in the browser (adaptive-logo.ts). Null where the logo as
     * it is will do, or cannot be changed (a logo on a solid box).
     *
     * @return array{light: string|null, dark: string|null}
     */
    public static function themed(?User $user = null): array
    {
        $church = self::church($user);
        $none = ['light' => null, 'dark' => null];

        if ($church === null || blank($church->logo) || ! $church->logo_adaptive) {
            return $none;
        }

        $paths = Cache::remember('core.logo-themed.'.md5($church->logo), now()->addMonth(), fn () => rescue(fn () => self::recolor($church->logo), $none, false));

        return array_map(fn (?string $path) => self::url($church, $path), $paths);
    }

    /** Files made from a logo, to go when it goes. */
    public static function forgetThemed(string $path): void
    {
        Storage::disk(config('modules.core.branding.disk'))->delete([self::themedPath($path, 'light'), self::themedPath($path, 'dark')]);
        Cache::forget('core.logo-themed.'.md5($path));
    }

    private static function themedPath(string $path, string $theme): string
    {
        return config('modules.core.branding.directory')."/{$theme}-".md5($path).'.png';
    }

    /**
     * @return array{light: string|null, dark: string|null}
     */
    private static function recolor(string $path): array
    {
        $disk = Storage::disk(config('modules.core.branding.disk'));
        $image = imagecreatefromstring((string) $disk->get($path));
        $made = ['light' => null, 'dark' => null];

        if ($image === false) {
            return $made;
        }

        // Large enough for the app, small enough to go through dot by dot.
        if (max(imagesx($image), imagesy($image)) > 512) {
            $scale = 512 / max(imagesx($image), imagesy($image));
            imagealphablending($image, false);
            $image = imagescale($image, (int) round(imagesx($image) * $scale), (int) round(imagesy($image) * $scale)) ?: $image;
        }

        imagepalettetotruecolor($image);
        [$width, $height] = [imagesx($image), imagesy($image)];
        $changed = ['light' => 0, 'dark' => 0];
        $clear = 0;
        $out = [];

        foreach (['light', 'dark'] as $theme) {
            $out[$theme] = imagecreatetruecolor($width, $height);
            imagealphablending($out[$theme], false);
            imagesavealpha($out[$theme], true);
        }

        for ($y = 0; $y < $height; $y++) {
            for ($x = 0; $x < $width; $x++) {
                $color = (int) imagecolorat($image, $x, $y);
                [$a, $r, $g, $b] = [($color >> 24) & 127, ($color >> 16) & 255, ($color >> 8) & 255, $color & 255];
                $light = 0.2126 * $r + 0.7152 * $g + 0.0722 * $b;
                $clear += $a > 119 ? 1 : 0;

                // How far a dot goes to the other tone; edges go part of it.
                $far = [
                    'light' => max($r, $g, $b) - min($r, $g, $b) < 50 ? min(1, max(0, ($light - 120) / 85)) : 0,
                    'dark' => min(1, max(0, (110 - $light) / 35)),
                ];

                foreach (['light' => [24, 24, 27], 'dark' => [250, 250, 250]] as $theme => $to) {
                    $part = $far[$theme];
                    $changed[$theme] += $part > 0.5 && $a < 119 ? 1 : 0;
                    imagesetpixel($out[$theme], $x, $y, $a << 24
                        | (int) round($r + ($to[0] - $r) * $part) << 16
                        | (int) round($g + ($to[1] - $g) * $part) << 8
                        | (int) round($b + ($to[2] - $b) * $part));
                }
            }
        }

        $dots = $width * $height;

        // On a solid white box all of it would turn black.
        if ($clear / $dots < 0.05) {
            return $made;
        }

        foreach ($out as $theme => $picture) {
            if ($changed[$theme] / max(1, $dots - $clear) >= 0.01) {
                ob_start();
                imagepng($picture);
                $disk->put(self::themedPath($path, $theme), (string) ob_get_clean());
                $made[$theme] = self::themedPath($path, $theme);
            }
        }

        return $made;
    }

    private static function church(?User $user): ?Church
    {
        return ($user?->church_id ? Church::query()->find($user->church_id) : null) ?? Church::default();
    }

    public static function url(?Church $church, ?string $path): ?string
    {
        if ($church === null || blank($path)) {
            return null;
        }

        // The timestamp makes browsers drop a cached old picture.
        return Storage::disk(config('modules.core.branding.disk'))->url($path).'?v='.$church->updated_at?->timestamp;
    }
}
