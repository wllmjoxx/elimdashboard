<?php

use App\Modules\Analytics\Http\Controllers\AnalyticsController;
use Illuminate\Support\Facades\Route;

// Routes of the Statistik Pengunjung module. Loaded with the "web" middleware group.
// Keep every route name under the "analytics." prefix.

Route::middleware(['auth', 'verified'])
    ->prefix('admin/analytics')
    ->name('analytics.')
    ->group(function () {
        Route::get('/', [AnalyticsController::class, 'index'])->name('index');
    });
