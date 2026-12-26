<?php

use App\Modules\Schedules\Http\Controllers\LeaveController;
use App\Modules\Schedules\Http\Controllers\MyScheduleController;
use App\Modules\Schedules\Http\Controllers\RosterController;
use App\Modules\Teams\Http\Middleware\RequireServiceAccess;
use Illuminate\Support\Facades\Route;

// Routes of the Jadwal Pelayanan module. Loaded with the "web" middleware group.
// Keep every route name under the "schedules." prefix.

Route::middleware(['auth', 'verified', 'throttle:service'])->prefix('pelayanan')->name('schedules.')->group(function () {
    // A servant's own schedule.
    Route::middleware(RequireServiceAccess::class)
        ->prefix('jadwal')
        ->controller(MyScheduleController::class)
        ->group(function () {
            Route::get('/', 'index')->name('mine');
            Route::get('/izin', 'leaves')->name('leaves.mine');
            Route::get('/tukar', 'swaps')->name('swaps.mine');
            Route::post('/tukar', 'requestSwap')->middleware('throttle:service-mail')->name('swaps.store');
            Route::post('/tukar/{swap}/jawab', 'answerSwap')->middleware('throttle:service-mail')->name('swaps.answer');
            Route::post('/tukar/{swap}/batal', 'cancelSwap')->middleware('throttle:service-mail')->name('swaps.cancel');
            Route::post('/izin', 'requestLeave')->middleware('throttle:service-mail')->name('leaves.store');
            Route::post('/izin/{leave}/batal', 'cancelLeave')->middleware('throttle:service-mail')->name('leaves.cancel');
        });

    // A team's month (?bulan=2027-01).
    Route::prefix('tim/{team}')->group(function () {
        Route::controller(RosterController::class)->prefix('jadwal')->group(function () {
            Route::get('/', 'show')->name('roster');
            Route::put('/pengaturan', 'settings')->name('settings');
            Route::put('/ibadah-rutin', 'posts')->name('posts');
            Route::post('/posisi', 'storePosition')->name('positions.store');
            Route::put('/posisi/{position}', 'updatePosition')->name('positions.update');
            Route::delete('/posisi/{position}', 'destroyPosition')->name('positions.destroy');
            Route::post('/buat', 'generate')->name('generate');
            Route::post('/ibadah', 'storeEvent')->name('events.store');
            Route::put('/ibadah/{event}', 'updateEvent')->name('events.update');
            Route::delete('/ibadah/{event}', 'destroyEvent')->name('events.destroy');
            Route::put('/ibadah/{event}/kebutuhan', 'need')->name('events.need');
            Route::put('/ibadah/{event}/petugas', 'assign')->name('events.assign');
            Route::get('/template', 'template')->name('template');
            Route::get('/gambar', 'image')->middleware('throttle:20,1')->name('image');
            Route::post('/unggah', 'import')->middleware('throttle:service-upload')->name('import');
            Route::put('/draf', 'saveDraft')->name('draft.save');
            Route::delete('/draf', 'discardDraft')->name('draft.discard');
            Route::post('/draf/simpan', 'applyDraft')->middleware('throttle:service-mail')->name('draft.apply');
            Route::post('/kirim', 'submit')->middleware('throttle:service-mail')->name('submit');
            Route::post('/setujui', 'approve')->middleware('throttle:service-mail')->name('approve');
            Route::post('/kembalikan', 'reject')->middleware('throttle:service-mail')->name('reject');
            Route::post('/tarik', 'withdraw')->middleware('throttle:service-mail')->name('withdraw');
        });

        Route::get('/izin', [LeaveController::class, 'index'])->name('leaves');
        Route::post('/izin/{leave}/putuskan', [LeaveController::class, 'review'])->middleware('throttle:service-mail')->name('leaves.review');
    });
});
