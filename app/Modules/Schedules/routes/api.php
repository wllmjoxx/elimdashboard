<?php

use App\Modules\Schedules\Http\Controllers\Api\ScheduleApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Jadwal Pelayanan module, mounted under /api/v1 with
// the app's token sign-in. Route names start with "schedules.api.".

Route::controller(ScheduleApiController::class)->prefix('pelayanan')->group(function () {
    Route::get('/jadwal', 'mine')->name('mine');
    Route::post('/jadwal/tukar', 'requestSwap')->name('swaps.store');
    Route::post('/jadwal/tukar/{swap}/jawab', 'answerSwap')->name('swaps.answer');
    Route::post('/jadwal/tukar/{swap}/batal', 'cancelSwap')->name('swaps.cancel');
    Route::post('/jadwal/izin', 'requestLeave')->name('leaves.store');
    Route::post('/jadwal/izin/{leave}/batal', 'cancelLeave')->name('leaves.cancel');

    Route::get('/tim/{team}/jadwal', 'roster')->name('roster');
    Route::post('/tim/{team}/jadwal/setujui', 'approve')->name('approve');
    Route::post('/tim/{team}/jadwal/kembalikan', 'reject')->name('reject');
    Route::get('/tim/{team}/izin', 'leaves')->name('leaves');
    Route::post('/tim/{team}/izin/{leave}/putuskan', 'reviewLeave')->name('leaves.review');
});
