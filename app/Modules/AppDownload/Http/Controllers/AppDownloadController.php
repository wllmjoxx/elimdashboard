<?php

namespace App\Modules\AppDownload\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\AppDownload\Models\AppRelease;
use App\Modules\AppDownload\Support\ApkManifest;
use App\Modules\Core\Models\AuditLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Admin › Aplikasi HP: upload a new APK. Its version is what the app
 * compares itself with to offer (or require) an update.
 */
class AppDownloadController extends Controller
{
    public function index(Request $request): Response
    {
        $release = AppRelease::current()?->load('uploader:id,name');

        return Inertia::render('app-download/index', [
            'release' => $release ? [
                'version' => $release->version,
                'notes' => $release->notes,
                'required' => $release->required,
                'sizeMb' => round($release->size / 1048576, 1),
                'downloads' => $release->downloads,
                'uploadedAt' => $release->created_at?->translatedFormat('j M Y, H.i'),
                'uploader' => $release->uploader?->name,
            ] : null,
            'maxMb' => (int) config('modules.app-download.max_mb'),
            'flash' => $request->session()->get('status'),
        ]);
    }

    /**
     * A new APK replaces the old one; the file goes to the private disk.
     */
    public function upload(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'version' => ['required', 'string', 'max:20', 'regex:/^\d+(\.\d+){0,2}$/'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'required' => ['boolean'],
            'file' => ['required', 'file', 'extensions:apk', 'max:'.((int) config('modules.app-download.max_mb') * 1024)],
        ], [
            'version.regex' => 'Tulis versi seperti 1.0.1 (angka dan titik), sama dengan versi di aplikasinya.',
            'file.uploaded' => 'File gagal diunggah. Biasanya karena lebih besar dari batas upload PHP di hosting (upload_max_filesize dan post_max_size).',
        ], [
            'version' => 'versi',
            'notes' => 'catatan',
            'file' => 'file APK',
        ]);

        $file = $data['file'];
        $handle = fopen($file->getRealPath(), 'rb');
        $magic = $handle ? (string) fread($handle, 4) : '';
        $handle && fclose($handle);

        // An APK is a ZIP archive: refuse anything else.
        if ($magic !== "PK\x03\x04") {
            throw ValidationException::withMessages(['file' => 'File ini bukan APK yang valid.']);
        }

        // The typed version must be the one inside the APK, or the app would
        // keep offering an update it can never reach (or never offer one).
        $inside = ApkManifest::versionName($file->getRealPath());

        if ($inside !== null && version_compare($inside, $data['version'], '!=')) {
            throw ValidationException::withMessages([
                'version' => "Versi di dalam APK ini {$inside}, bukan {$data['version']}. Isi {$inside}, atau unggah APK yang benar.",
            ]);
        }

        $current = AppRelease::current();

        if ($current && version_compare($data['version'], $current->version, '<')) {
            throw ValidationException::withMessages([
                'version' => "Versi {$data['version']} lebih lama dari yang sekarang ({$current->version}). Unggah APK yang lebih baru.",
            ]);
        }

        $disk = Storage::disk('local');
        $path = $disk->putFileAs('app-releases', $file, Str::uuid().'.apk');
        abort_unless(is_string($path), 500);

        $old = AppRelease::query()->get();
        $release = AppRelease::query()->create([
            'version' => $data['version'],
            'notes' => $data['notes'] ?? null,
            'required' => (bool) ($data['required'] ?? false),
            'path' => $path,
            'size' => $file->getSize(),
            'uploaded_by' => $request->user()->id,
        ]);

        foreach ($old as $previous) {
            $disk->delete($previous->path);
            $previous->delete();
        }

        AuditLog::record('app-download.release.uploaded', $release, ['version' => $release->version]);

        return back()->with('status', "Aplikasi versi {$release->version} diunggah.");
    }
}
