<?php

use App\Modules\Core\Http\Controllers\BrandingController;
use App\Modules\Core\Http\Controllers\CoreController;
use Illuminate\Support\Facades\Route;

// Cabang & Akses for the app (/api/v1/kelola/...), served by the same
// controllers and the same permissions as the website.

Route::middleware('can:core.view')->prefix('cabang')->group(function () {
    Route::get('/', [CoreController::class, 'index'])->name('index');
    Route::post('/{church}/identitas', [BrandingController::class, 'update'])
        ->middleware(['can:core.branding.manage', 'throttle:20,1'])
        ->name('branding.update');
});
