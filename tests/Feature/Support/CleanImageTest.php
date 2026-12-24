<?php

namespace Tests\Feature\Support;

use App\Support\Images\CleanImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class CleanImageTest extends TestCase
{
    public function test_jpeg_is_redrawn_without_hidden_data(): void
    {
        Storage::fake('public');
        $file = UploadedFile::fake()->image('foto.jpg', 300, 200);
        file_put_contents($file->getRealPath(), file_get_contents($file->getRealPath()).'GPSLatitude<script>');

        $path = CleanImage::store($file, 'test', 'public');
        $bytes = Storage::disk('public')->get($path);

        $this->assertStringEndsWith('.jpg', $path);
        $this->assertStringStartsWith("\xFF\xD8", $bytes);
        $this->assertStringNotContainsString('GPSLatitude', $bytes);
    }

    public function test_png_keeps_its_format(): void
    {
        Storage::fake('public');

        $path = CleanImage::store(UploadedFile::fake()->image('logo.png', 120, 120), 'test', 'public');

        $this->assertStringEndsWith('.png', $path);
        $this->assertStringStartsWith("\x89PNG", Storage::disk('public')->get($path));
    }

    public function test_a_file_that_is_not_a_picture_is_refused(): void
    {
        Storage::fake('public');
        $this->expectException(ValidationException::class);

        CleanImage::store(UploadedFile::fake()->createWithContent('x.jpg', 'not an image'), 'test', 'public');
    }
}
