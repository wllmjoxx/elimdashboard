<?php

namespace App\Modules\Core\Support;

use App\Models\User;
use App\Modules\Core\Models\Church;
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
        $church = ($user?->church_id ? Church::query()->find($user->church_id) : null) ?? Church::default();

        return [
            'logoUrl' => self::url($church, $church?->logo),
            'faviconUrl' => self::url($church, $church?->favicon),
            'logoAdaptive' => (bool) ($church->logo_adaptive ?? true),
        ];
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
