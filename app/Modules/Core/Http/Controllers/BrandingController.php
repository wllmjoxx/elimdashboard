<?php

namespace App\Modules\Core\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Support\CurrentChurch;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Logo and browser-tab icon of a branch. Admin manages their own branch,
 * Superadmin any branch. SVG is refused: opened directly it could run script.
 */
class BrandingController extends Controller
{
    public function update(Request $request, Church $church, CurrentChurch $current): RedirectResponse
    {
        $this->authorizeChurch($church, $current);
        $config = config('modules.core.branding');

        $request->validate([
            'logo' => ['nullable', 'image', 'mimes:png,webp,jpg,jpeg', 'max:'.$config['logo_max_kb'], Rule::dimensions()->minWidth(64)->minHeight(64)->maxWidth(4000)->maxHeight(4000)],
            'favicon' => ['nullable', 'image', 'mimes:png', 'max:'.$config['favicon_max_kb'], Rule::dimensions()->minWidth(64)->minHeight(64)->maxWidth(1024)->maxHeight(1024)->ratio(1)],
            'remove_logo' => ['boolean'],
            'remove_favicon' => ['boolean'],
            'logo_adaptive' => ['sometimes', 'boolean'],
        ], ['favicon.dimensions' => 'Ikon tab harus persegi, 64–1024 px.'], ['logo' => 'logo', 'favicon' => 'ikon tab']);

        $disk = Storage::disk($config['disk']);

        foreach (['logo', 'favicon'] as $field) {
            $old = $church->{$field};

            if ($old && ($request->boolean("remove_{$field}") || $request->hasFile($field))) {
                $disk->delete($old);
                $church->{$field} = null;
            }

            if ($request->hasFile($field)) {
                $church->{$field} = $this->storeClean($request->file($field), $config);
            }
        }

        if ($request->has('logo_adaptive')) {
            $church->logo_adaptive = $request->boolean('logo_adaptive');
        }

        $church->save();
        $church->touch();
        AuditLog::record('core.branding.updated', $church);

        return back()->with('status', 'Logo dan ikon tab disimpan.');
    }

    /**
     * Saves the picture re-drawn as a fresh PNG, which drops camera data
     * (EXIF, location) and anything hidden in the file besides the pixels.
     *
     * @param  array<string, mixed>  $config
     */
    private function storeClean(UploadedFile $file, array $config): string
    {
        if (! function_exists('imagecreatefromstring')) {
            return $file->store($config['directory'], $config['disk']);
        }

        $image = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));

        if ($image === false) {
            throw ValidationException::withMessages(['logo' => 'Gambar tidak bisa dibaca. Coba file lain.']);
        }

        imagealphablending($image, false);
        imagesavealpha($image, true);
        ob_start();
        imagepng($image, null, 9);
        $png = (string) ob_get_clean();

        $path = $config['directory'].'/'.Str::random(40).'.png';
        Storage::disk($config['disk'])->put($path, $png);

        return $path;
    }

    private function authorizeChurch(Church $church, CurrentChurch $current): void
    {
        abort_if($current->restricts() && $current->id() !== $church->id, 404);
    }
}
