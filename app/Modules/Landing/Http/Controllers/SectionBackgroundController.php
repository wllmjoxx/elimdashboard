<?php

namespace App\Modules\Landing\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Landing\Models\SiteSection;
use App\Support\Images\CleanImage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Background picture behind a homepage section, with how dark the layer over
 * it is. Without a picture the section keeps its plain dark background.
 */
class SectionBackgroundController extends Controller
{
    /** Homepage sections that take a background (segments have their own image). */
    public const KEYS = ['hero', 'events', 'devotional', 'schedule', 'gallery', 'pastor', 'testimonies'];

    public function update(Request $request, string $section): RedirectResponse
    {
        $config = config('modules.landing.section_background');

        $data = $request->validate([
            'image' => [
                'nullable',
                'image',
                'mimes:'.implode(',', $config['mimes']),
                'max:'.$config['max_kb'],
                Rule::dimensions()
                    ->minWidth($config['min_width'])
                    ->minHeight($config['min_height'])
                    ->maxWidth($config['max_width'])
                    ->maxHeight($config['max_height']),
            ],
            'overlay' => ['required', 'integer', 'between:0,90'],
        ], [], ['image' => 'gambar latar', 'overlay' => 'kegelapan']);

        $model = $this->section($section);
        $background = $model->content['background'] ?? [];

        if ($request->hasFile('image')) {
            $disk = Storage::disk($config['disk']);

            if ($old = $background['image'] ?? null) {
                $disk->delete($old);
            }

            $background['image'] = CleanImage::store($request->file('image'), $config['directory'], $config['disk']);
        }

        $background['overlay'] = (int) $data['overlay'];
        $model->content = [...$model->content, 'background' => $background];
        $model->save();
        AuditLog::record('landing.background.updated', $model, ['section' => $section]);

        return back()->with('status', 'Gambar latar disimpan.');
    }

    public function destroy(string $section): RedirectResponse
    {
        $model = $this->section($section);

        if ($old = $model->content['background']['image'] ?? null) {
            Storage::disk(config('modules.landing.section_background.disk'))->delete($old);
        }

        $content = $model->content;
        unset($content['background']);
        $model->content = $content;
        $model->save();
        AuditLog::record('landing.background.removed', $model, ['section' => $section]);

        return back()->with('status', 'Gambar latar dihapus.');
    }

    private function section(string $key): SiteSection
    {
        return SiteSection::query()->where('key', $key)->firstOrFail();
    }
}
