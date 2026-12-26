<?php

use App\Modules\Schedules\Http\Controllers\Api\ScheduleApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Jadwal Pelayanan module, mounted under /api/v1 with
// the app's token sign-in. Route names start with "schedules.api.".

Route::controller(ScheduleApiController::class)->prefix('pelayanan')->middleware('throttle:service')->group(function () {
    Route::get('/jadwal', 'mine')->name('mine');
    Route::post('/jadwal/tukar', 'requestSwap')->middleware('throttle:service-mail')->name('swaps.store');
    Route::post('/jadwal/tukar/{swap}/jawab', 'answerSwap')->middleware('throttle:service-mail')->name('swaps.answer');
    Route::post('/jadwal/tukar/{swap}/batal', 'cancelSwap')->middleware('throttle:service-mail')->name('swaps.cancel');
    Route::post('/jadwal/izin', 'requestLeave')->middleware('throttle:service-mail')->name('leaves.store');
    Route::post('/jadwal/izin/{leave}/batal', 'cancelLeave')->middleware('throttle:service-mail')->name('leaves.cancel');

    Route::get('/tim/{team}/jadwal', 'roster')->name('roster');
    Route::post('/tim/{team}/jadwal/setujui', 'approve')->middleware('throttle:service-mail')->name('approve');
    Route::post('/tim/{team}/jadwal/kembalikan', 'reject')->middleware('throttle:service-mail')->name('reject');
    Route::get('/tim/{team}/izin', 'leaves')->name('leaves');
    Route::post('/tim/{team}/izin/{leave}/putuskan', 'reviewLeave')->middleware('throttle:service-mail')->name('leaves.review');
});
