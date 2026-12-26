<?php

use App\Modules\Core\Http\Controllers\BrandingController;
use App\Modules\Core\Http\Controllers\ChurchController;
use App\Modules\Core\Http\Controllers\CoreController;
use App\Modules\Core\Http\Controllers\GoogleLoginController;
use App\Modules\Core\Http\Controllers\NotificationInboxController;
use App\Modules\Core\Http\Controllers\OtpLoginController;
use Illuminate\Support\Facades\Route;

// Routes of the Cabang & Akses module. Loaded with the "web" middleware group.
// Keep every route name under the "core." prefix.

// "Masuk dengan kode email" (PRD 4.4), for guests only.
Route::middleware('guest')
    ->prefix('login/kode')
    ->name('core.otp.')
    ->controller(OtpLoginController::class)
    ->group(function () {
        Route::get('/', 'create')->name('create');
        Route::post('/', 'store')->middleware('throttle:otp-send')->name('store');
        Route::get('/verifikasi', 'edit')->name('verify');
        Route::post('/verifikasi', 'update')->middleware('throttle:otp-verify')->name('update');
    });

// "Masuk dengan Google"; the callback address is entered at Google.
Route::prefix('login/google')
    ->name('core.google.')
    ->middleware('throttle:20,1')
    ->controller(GoogleLoginController::class)
    ->group(function () {
        Route::get('/', 'redirect')->name('redirect');
        Route::get('/konfirmasi', 'confirm')->middleware('auth')->name('confirm');
        Route::get('/selesai', 'callback')->name('callback');
    });

// The bell in the admin header: one's own notifications.
Route::middleware(['auth', 'throttle:60,1'])
    ->prefix('notifikasi')
    ->name('core.notifications.')
    ->controller(NotificationInboxController::class)
    ->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/baca', 'readAll')->name('read-all');
        Route::post('/{notification}/baca', 'read')->whereUuid('notification')->name('read');
    });

Route::middleware(['auth', 'verified', 'can:core.view'])
    ->prefix('admin/core')
    ->name('core.')
    ->group(function () {
        Route::get('/', [CoreController::class, 'index'])->name('index');
        Route::post('/cabang/{church}/identitas', [BrandingController::class, 'update'])
            ->middleware(['can:core.branding.manage', 'throttle:20,1'])
            ->name('branding.update');

        Route::middleware('can:core.churches.manage')
            ->prefix('cabang')
            ->name('churches.')
            ->controller(ChurchController::class)
            ->group(function () {
                Route::post('/', 'store')->name('store');
                Route::put('/{church}', 'update')->name('update');
                Route::delete('/{church}', 'destroy')->name('destroy');
            });
    });
