<?php

use App\Modules\Guard\Http\Controllers\GuardController;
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
