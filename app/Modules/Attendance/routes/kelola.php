<?php

use App\Modules\Attendance\Http\Controllers\SiteController;
use App\Modules\Attendance\Http\Controllers\TeamAttendanceController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controllers and the same permissions as the website.

Route::middleware('can:attendance.manage')
    ->prefix('lokasi-absen')
    ->controller(SiteController::class)
    ->group(function () {
        Route::get('/', 'index')->name('sites');
        Route::get('/baru', 'create')->name('sites.create');
        Route::post('/', 'store')->name('sites.store');
        Route::get('/{site}', 'edit')->name('sites.edit');
        Route::put('/{site}', 'update')->name('sites.update');
        Route::delete('/{site}', 'destroy')->name('sites.destroy');
    });

Route::prefix('tim/{team}/absensi')->controller(TeamAttendanceController::class)->group(function () {
    Route::get('/', 'index')->name('team');
    Route::post('/{assignment}/koreksi', 'correct')->middleware('throttle:service-mail')->name('correct');
    Route::post('/{assignment}/tinjau', 'review')->middleware('throttle:service-mail')->name('review');
    Route::put('/pengingat', 'reminders')->name('reminders');
});
