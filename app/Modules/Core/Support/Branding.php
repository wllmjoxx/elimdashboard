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
