<?php

use App\Modules\Kpi\Http\Controllers\KpiController;
use App\Modules\Teams\Http\Middleware\RequireServiceAccess;
use Illuminate\Support\Facades\Route;

// Routes of the Laporan KPI module. Loaded with the "web" middleware group.
// Keep every route name under the "kpi." prefix.

Route::middleware(['auth', 'verified', 'throttle:service', RequireServiceAccess::class])->name('kpi.')->controller(KpiController::class)->group(function () {
    Route::get('/pelayanan/dasbor', 'dashboard')->name('dashboard');

    Route::prefix('pelayanan/tim/{team}/kpi')->group(function () {
        Route::get('/', 'index')->name('team');
        Route::put('/bobot', 'weights')->name('weights');
        Route::post('/catatan', 'storeNote')->middleware('throttle:service-mail')->name('notes.store');
        Route::delete('/catatan/{note}', 'destroyNote')->name('notes.destroy');
    });
});
