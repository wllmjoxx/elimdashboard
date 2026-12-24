<?php

use App\Modules\Events\Http\Controllers\EventsController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controller as the website. See MobileApi::webRoutes().

Route::prefix('kegiatan')->controller(EventsController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::get('/baru', 'create')->name('create');
    Route::post('/', 'store')->name('store');
    Route::get('/{event}', 'edit')->name('edit');
    // POST with _method=PUT so the image can be sent as multipart.
    Route::put('/{event}', 'update')->name('update');
    Route::delete('/{event}', 'destroy')->name('destroy');
});
