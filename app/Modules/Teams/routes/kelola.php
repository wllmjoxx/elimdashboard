<?php

use App\Modules\Teams\Http\Controllers\TeamsController;
use Illuminate\Support\Facades\Route;

// Admin pages of this module for the app (/api/v1/kelola/...), served by the
// same controller and the same permission as the website.

Route::middleware('can:teams.manage')
    ->prefix('tim')
    ->controller(TeamsController::class)
    ->group(function () {
        Route::get('/', 'index')->name('index');
        Route::post('/', 'store')->name('store');
        Route::put('/{team}', 'update')->name('update');
        Route::post('/bidang', 'storeDivision')->name('divisions.store');
        Route::put('/bidang/{division}', 'updateDivision')->name('divisions.update');
        Route::delete('/bidang/{division}', 'destroyDivision')->name('divisions.destroy');
    });
