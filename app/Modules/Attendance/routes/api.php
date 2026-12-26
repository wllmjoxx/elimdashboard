<?php

use App\Modules\Attendance\Http\Controllers\Api\AttendanceApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Absensi module (/api/v1, names "attendance.api.").

Route::controller(AttendanceApiController::class)->prefix('pelayanan')->middleware('throttle:service')->group(function () {
    Route::get('/absen', 'mine')->name('mine');
    Route::post('/absen/{assignment}/siap', 'confirm')->name('confirm');
    Route::post('/absen/{assignment}/cek', 'check')->middleware('throttle:30,1')->name('check');
    Route::post('/absen/{assignment}/manual', 'request')->middleware('throttle:service-mail')->name('request');
    Route::post('/absen/{assignment}', 'checkIn')->middleware('throttle:10,1')->name('checkin');
    Route::get('/tim/{team}/absensi', 'team')->name('team');
});
