<?php

use App\Modules\Devotionals\Http\Controllers\DevotionalsController;
use Illuminate\Support\Facades\Route;

// The admin pages of this module, served to the app (/api/v1/kelola/...)
// by the same controller as the website. See MobileApi::webRoutes().

Route::prefix('renungan')->controller(DevotionalsController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::get('/baru', 'create')->name('create');
    Route::post('/', 'store')->name('store');
    Route::get('/{devotional}', 'edit')->name('edit');
    Route::put('/{devotional}', 'update')->name('update');
    Route::post('/{devotional}/terbitkan', 'publish')->name('publish');
    Route::post('/{devotional}/tarik', 'unpublish')->name('unpublish');
    Route::delete('/{devotional}', 'destroy')->name('destroy');
});
