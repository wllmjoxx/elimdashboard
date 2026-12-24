<?php

use App\Modules\AppDownload\Http\Controllers\AppDownloadController;
use App\Modules\AppDownload\Http\Controllers\PublicAppController;
use Illuminate\Support\Facades\Route;

// Routes of the Aplikasi HP module. Loaded with the "web" middleware group.
// Keep every route name under the "app-download." prefix.

Route::name('app-download.public.')->controller(PublicAppController::class)->group(function () {
    Route::get('/aplikasi', 'index')->name('index');
    Route::get('/aplikasi/unduh', 'download')->middleware('throttle:20,1')->name('download');
});

Route::middleware(['auth', 'verified', 'can:app-download.manage'])
    ->prefix('admin/aplikasi')
    ->name('app-download.')
    ->controller(AppDownloadController::class)
    ->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/rilis', 'upload')->middleware('throttle:10,1')->name('upload');
    });
