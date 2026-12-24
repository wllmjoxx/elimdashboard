<?php

namespace App\Support\Images;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Stores an uploaded picture re-drawn from its pixels, in the same format
 * (PNG and WebP keep transparency). Camera data (EXIF, GPS location) and
 * anything hidden in the file besides the picture are dropped.
 */
final class CleanImage
{
    public static function store(UploadedFile $file, string $directory, string $disk, string $field = 'image'): string
    {
        if (! function_exists('imagecreatefromstring')) {
            return $file->store($directory, $disk);
        }

        $image = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));

        if ($image === false) {
            throw ValidationException::withMessages([$field => 'Gambar tidak bisa dibaca. Coba file lain.']);
        }

        $image = self::upright($image, $file);
        $mime = (string) $file->getMimeType();

        ob_start();

        if ($mime === 'image/png' || $mime === 'image/webp') {
            imagealphablending($image, false);
            imagesavealpha($image, true);
        }

        $extension = match (true) {
            $mime === 'image/png' => imagepng($image, null, 9) ? 'png' : 'png',
            $mime === 'image/webp' && function_exists('imagewebp') => imagewebp($image, null, 85) ? 'webp' : 'webp',
            default => imagejpeg($image, null, 85) ? 'jpg' : 'jpg',
        };

        $bytes = (string) ob_get_clean();
        $path = trim($directory, '/').'/'.Str::random(40).'.'.$extension;
        Storage::disk($disk)->put($path, $bytes);

        return $path;
    }

    /**
     * Phones save portrait photos sideways with an EXIF turn flag; apply it
     * before the flag is dropped.
     */
    private static function upright(\GdImage $image, UploadedFile $file): \GdImage
    {
        if (! function_exists('exif_read_data') || $file->getMimeType() !== 'image/jpeg') {
            return $image;
        }

        $orientation = (int) (@exif_read_data($file->getRealPath())['Orientation'] ?? 1);
        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        return $angle === 0 ? $image : (imagerotate($image, $angle, 0) ?: $image);
    }
}
