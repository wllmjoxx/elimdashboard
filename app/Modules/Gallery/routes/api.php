<?php

use App\Modules\Gallery\Http\Controllers\GalleryController;
use App\Modules\Gallery\Http\Controllers\GallerySourceController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controllers as the website. See MobileApi::webRoutes().

Route::prefix('galeri/sumber')->controller(GallerySourceController::class)->group(function () {
    Route::put('/', 'update')->name('source.update');
    Route::delete('/instagram', 'disconnect')->name('source.disconnect');
});

Route::prefix('galeri')->controller(GalleryController::class)->scopeBindings()->group(function () {
    Route::get('/', 'index')->name('index');
    Route::post('/', 'store')->name('store');
    Route::get('/{album}', 'show')->name('show');
    Route::put('/{album}', 'update')->name('update');
    Route::delete('/{album}', 'destroy')->name('destroy');
    Route::post('/{album}/foto', 'upload')->name('photos.store');
    Route::put('/{album}/foto/{photo}', 'updatePhoto')->name('photos.update');
    Route::post('/{album}/foto/{photo}/pindah', 'movePhoto')->name('photos.move');
    Route::delete('/{album}/foto/{photo}', 'destroyPhoto')->name('photos.destroy');
});
