<?php

use App\Modules\Prayer\Http\Controllers\PrayerController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controller as the website. See MobileApi::webRoutes().

Route::prefix('doa')->controller(PrayerController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::post('/{prayerRequest}/status', 'updateStatus')->name('status');
    Route::delete('/{prayerRequest}', 'destroy')->name('destroy');
});
