<?php

use App\Modules\Guard\Http\Controllers\GuardController;
use App\Modules\Guard\Http\Controllers\GuardedIpController;
use App\Modules\Guard\Http\Controllers\VerifyController;
use Illuminate\Support\Facades\Route;

// Part of Pengaturan. Keep every route name under the "guard." prefix.
Route::middleware(['auth', 'verified', 'can:guard.view'])
    ->prefix('settings/cek-keamanan')
    ->name('guard.')
    ->controller(GuardController::class)
    ->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'check')->middleware('throttle:6,1')->name('check');
    });

// Closing, trusting and releasing addresses (Riwayat Aktivitas › Keamanan).
Route::middleware(['auth', 'verified', 'can:guard.view', 'throttle:30,1'])
    ->prefix('admin/pengaman-ip')
    ->name('guard.ips.')
    ->controller(GuardedIpController::class)
    ->group(function () {
        Route::post('/', 'store')->name('store');
        Route::delete('/{ip}', 'destroy')->whereNumber('ip')->name('destroy');
    });

// The puzzle for visitors from a marked address.
Route::middleware('throttle:guard-verify')
    ->name('guard.verify.')
    ->controller(VerifyController::class)
    ->group(function () {
        Route::get('/verifikasi', 'show')->name('show');
        Route::post('/verifikasi', 'store')->name('store');
    });
