<?php

use App\Modules\ActivityLog\Http\Controllers\ActivityLogController;
use Illuminate\Support\Facades\Route;

// Routes of the Riwayat Aktivitas module. Loaded with the "web" middleware group.
// Keep every route name under the "activity-log." prefix.

Route::middleware(['auth', 'verified', 'can:activity-log.view'])
    ->prefix('admin/activity-log')
    ->name('activity-log.')
    ->group(function () {
        Route::get('/', [ActivityLogController::class, 'index'])->name('index');
    });
