<?php

namespace App\Modules\AppDownload\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\AppDownload\Models\AppRelease;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * "Aplikasi": the Android app for direct download, and the iPhone way
 * (the website on the Home Screen).
 */
class PublicAppController extends Controller
{
    public function index(): Response
    {
        $release = AppRelease::current();

        return Inertia::render('app-download/public/index', [
            'release' => $release ? [
                'version' => $release->version,
                'notes' => $release->notes,
                'sizeMb' => round($release->size / 1048576, 1),
                'updatedAt' => $release->created_at?->translatedFormat('j F Y'),
            ] : null,
        ])->withViewData('seo', [
            'title' => 'Aplikasi HP',
            'description' => 'Unduh aplikasi GGP Elim untuk Android, atau pakai website GGP Elim di iPhone.',
        ]);
    }

    public function download(): StreamedResponse
    {
        $release = AppRelease::current();
        $disk = Storage::disk('local');

        abort_unless($release && $disk->exists($release->path), 404);

        $release->increment('downloads');

        return $disk->download($release->path, $release->fileName(), [
            'Content-Type' => 'application/vnd.android.package-archive',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
