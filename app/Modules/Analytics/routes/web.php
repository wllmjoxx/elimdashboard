<?php

use App\Modules\Analytics\Http\Controllers\AnalyticsController;
use Illuminate\Support\Facades\Route;

// Routes of the Statistik Pengunjung module. Loaded with the "web" middleware group.
// Keep every route name under the "analytics." prefix.

// Many phones share the church's address, so the limit is wide.
Route::post('/statistik/kunjungan', [AnalyticsController::class, 'beat'])
    ->middleware('throttle:600,1')
    ->name('analytics.beat');

Route::middleware(['auth', 'verified', 'can:analytics.view'])
    ->prefix('admin/analytics')
    ->name('analytics.')
    ->group(function () {
        Route::get('/', [AnalyticsController::class, 'index'])->name('index');
    });
