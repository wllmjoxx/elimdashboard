<?php

use App\Modules\Attendance\Http\Controllers\MyAttendanceController;
use App\Modules\Attendance\Http\Controllers\SiteController;
use App\Modules\Attendance\Http\Controllers\TeamAttendanceController;
use App\Modules\Teams\Http\Middleware\RequireServiceAccess;
use Illuminate\Support\Facades\Route;

// Routes of the Absensi module. Loaded with the "web" middleware group.
// Keep every route name under the "attendance." prefix.

// "Konfirmasi hadir" from the reminder email: the link opens a page, the button
// on it records the answer.
Route::get('/siap-bertugas/{assignment}', [MyAttendanceController::class, 'confirmFromEmail'])
    ->middleware(['signed', 'throttle:20,1'])
    ->name('attendance.confirm.link');
Route::post('/siap-bertugas/{assignment}', [MyAttendanceController::class, 'storeFromEmail'])
    ->middleware(['signed', 'throttle:20,1'])
    ->name('attendance.confirm.store');

Route::middleware(['auth', 'verified', 'throttle:service'])->name('attendance.')->group(function () {
    Route::middleware(RequireServiceAccess::class)->prefix('pelayanan/absen')->controller(MyAttendanceController::class)->group(function () {
        Route::get('/', 'index')->name('mine');
        Route::post('/{assignment}/siap', 'confirm')->name('confirm');
        Route::post('/{assignment}/manual', 'request')->middleware('throttle:service-mail')->name('request');
        Route::post('/{assignment}', 'checkIn')->middleware('throttle:10,1')->name('checkin');
    });

    Route::prefix('pelayanan/tim/{team}/absensi')->controller(TeamAttendanceController::class)->group(function () {
        Route::get('/', 'index')->name('team');
        Route::post('/{assignment}/koreksi', 'correct')->middleware('throttle:service-mail')->name('correct');
        Route::post('/{assignment}/tinjau', 'review')->middleware('throttle:service-mail')->name('review');
        Route::put('/pengingat', 'reminders')->name('reminders');
    });

    Route::middleware('can:attendance.manage')->prefix('admin/absensi')->controller(SiteController::class)->group(function () {
        Route::get('/', 'index')->name('sites');
        Route::get('/baru', 'create')->name('sites.create');
        Route::post('/', 'store')->name('sites.store');
        Route::get('/{site}/ubah', 'edit')->name('sites.edit');
        Route::put('/{site}', 'update')->name('sites.update');
        Route::delete('/{site}', 'destroy')->name('sites.destroy');
    });
});
