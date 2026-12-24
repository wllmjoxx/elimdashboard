<?php

use App\Modules\Announcements\Http\Controllers\AnnouncementsController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controller as the website. See MobileApi::webRoutes().

Route::prefix('pengumuman')->controller(AnnouncementsController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::get('/baru', 'create')->name('create');
    Route::post('/', 'store')->name('store');
    Route::get('/{announcement}', 'edit')->name('edit');
    Route::put('/{announcement}', 'update')->name('update');
    Route::delete('/{announcement}', 'destroy')->name('destroy');
});
