<?php

use App\Modules\Schedules\Http\Controllers\LeaveController;
use App\Modules\Schedules\Http\Controllers\RosterController;
use Illuminate\Support\Facades\Route;

// A team's schedule maker for the app (/api/v1/kelola/...), served by the
// same controllers as the website; they check the team level themselves.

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
});
