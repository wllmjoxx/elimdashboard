<?php

use App\Modules\Landing\Http\Controllers\GallerySettingsController;
use App\Modules\Landing\Http\Controllers\HeroMediaController;
use App\Modules\Landing\Http\Controllers\LandingController;
use App\Modules\Landing\Http\Controllers\PastorPhotoController;
use App\Modules\Landing\Http\Controllers\ScheduleController;
use App\Modules\Landing\Http\Controllers\SectionBackgroundController;
use App\Modules\Landing\Http\Controllers\SectionController;
use App\Modules\Landing\Http\Controllers\SegmentController;
use App\Modules\Landing\Models\SiteSection;
use App\Modules\Landing\Support\SectionEditor;
use Illuminate\Support\Facades\Route;

// Landing page editor for the app (/api/v1/kelola/landing/...), served by
// the same controllers and the same permission as the website.

Route::middleware('can:landing.manage')->prefix('landing')->group(function () {
    Route::get('/', [SectionController::class, 'index'])->name('index');
    Route::post('/bagian/urutan', [SectionController::class, 'reorder'])->name('sections.order');
    Route::get('/bagian/{section}', [SectionController::class, 'edit'])
        ->whereIn('section', SectionEditor::EDITABLE)
        ->name('sections.edit');
    Route::put('/bagian/{section}', [SectionController::class, 'update'])
        ->whereIn('section', SectionEditor::EDITABLE)
        ->name('sections.update');
    Route::post('/bagian/{section}/tampil', [SectionController::class, 'visibility'])
        ->whereIn('section', SiteSection::KEYS)
        ->name('sections.visibility');
    Route::post('/bagian/{section}/latar', [SectionBackgroundController::class, 'update'])
        ->whereIn('section', SectionBackgroundController::KEYS)
        ->name('sections.background');
    Route::delete('/bagian/{section}/latar', [SectionBackgroundController::class, 'destroy'])
        ->whereIn('section', SectionBackgroundController::KEYS)
        ->name('sections.background.destroy');

    Route::get('/segmen', [LandingController::class, 'index'])->name('segments.edit');
    Route::post('/segmen/{segment}', [SegmentController::class, 'update'])
        ->whereIn('segment', SiteSection::SEGMENT_KEYS)
        ->name('segments.update');
    Route::post('/galeri', [GallerySettingsController::class, 'update'])->name('gallery.update');

    Route::post('/gembala/foto', [PastorPhotoController::class, 'update'])->name('pastor.photo');
    Route::delete('/gembala/foto', [PastorPhotoController::class, 'destroy'])->name('pastor.photo.destroy');

    Route::get('/video', [HeroMediaController::class, 'index'])->name('media.index');
    Route::put('/live', [HeroMediaController::class, 'updateLive'])->name('live.update');
    Route::put('/mode-video', [HeroMediaController::class, 'updateMode'])->name('media.mode');
    Route::post('/video', [HeroMediaController::class, 'store'])->name('videos.store');
    Route::post('/video/urutan', [HeroMediaController::class, 'reorder'])->name('videos.order');
    Route::patch('/video/{video}', [HeroMediaController::class, 'update'])->name('videos.update');
    Route::delete('/video/{video}', [HeroMediaController::class, 'destroy'])->name('videos.destroy');

    Route::get('/jadwal', [ScheduleController::class, 'index'])->name('schedule.index');
    Route::post('/jadwal', [ScheduleController::class, 'store'])->name('schedule.store');
    Route::put('/jadwal/{schedule}', [ScheduleController::class, 'update'])->name('schedule.update');
    Route::delete('/jadwal/{schedule}', [ScheduleController::class, 'destroy'])->name('schedule.destroy');
});
