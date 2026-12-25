<?php

use App\Modules\Backup\Http\Controllers\BackupController;
use App\Modules\Core\Http\Middleware\ConfirmWithGoogle;
use Illuminate\Support\Facades\Route;

// Part of Pengaturan. Keep every route name under the "backup." prefix.
Route::middleware(['auth', 'verified', 'can:backup.manage', ConfirmWithGoogle::class])
    ->prefix('settings/cadangan')
    ->name('backup.')
    ->controller(BackupController::class)
    ->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'send')->name('send');
        Route::put('/jeda', 'plan')->middleware('throttle:20,1')->name('plan');
    });
