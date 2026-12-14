<?php

use App\Modules\Kpi\Http\Controllers\Api\KpiApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Laporan KPI module (/api/v1, names "kpi.api.").

Route::controller(KpiApiController::class)->prefix('pelayanan')->middleware('throttle:service')->group(function () {
    Route::get('/dasbor', 'dashboard')->name('dashboard');
    Route::get('/tim/{team}/kpi', 'team')->name('team');
    Route::post('/tim/{team}/kpi/catatan', 'storeNote')->middleware('throttle:service-mail')->name('notes.store');
});
