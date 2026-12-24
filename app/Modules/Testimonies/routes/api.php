<?php

use App\Modules\Testimonies\Http\Controllers\TestimoniesController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controller as the website. See MobileApi::webRoutes().

Route::prefix('kesaksian')->controller(TestimoniesController::class)->group(function () {
    Route::get('/', 'index')->name('index');
    Route::put('/{testimony}', 'update')->name('update');
    Route::post('/{testimony}/moderasi', 'moderate')->name('moderate');
    Route::post('/{testimony}/sorot', 'feature')->name('feature');
    Route::delete('/{testimony}', 'destroy')->name('destroy');
});
