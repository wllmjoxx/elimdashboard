<?php

use App\Modules\Members\Http\Controllers\MemberProfileController;
use App\Modules\Members\Http\Controllers\MembersController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controllers as the website. See MobileApi::webRoutes().

Route::prefix('jemaat')->group(function () {
    Route::controller(MembersController::class)->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/{member}/setujui', 'approve')->name('approve');
        Route::post('/{member}/tolak', 'reject')->name('reject');
        Route::post('/{member}/minta-data', 'requestInfo')->name('request-info');
        Route::post('/{member}/status', 'updateStatus')->name('status');
    });

    Route::get('/{member}', [MemberProfileController::class, 'show'])->whereNumber('member')->name('show');
    Route::get('/{member}/foto', [MemberProfileController::class, 'photo'])->whereNumber('member')->name('photo');
    Route::post('/{member}/keanggotaan', [MemberProfileController::class, 'updateMembership'])->name('membership');
});
