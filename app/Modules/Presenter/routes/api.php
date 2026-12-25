<?php

use App\Modules\Presenter\Http\Controllers\Api\LicenseController;
use App\Modules\Presenter\Http\Controllers\Api\TrialController;
use Illuminate\Support\Facades\Route;

// API for the Elim Presenter desktop app, mounted at /api/presenter/v1 by
// PresenterServiceProvider (no session). Route names start with
// "presenter.api.".

Route::post('/trial', [TrialController::class, 'store'])->middleware('throttle:presenter-trial')->name('trial.store');
Route::post('/trial/verify', [TrialController::class, 'verify'])->middleware('throttle:10,1')->name('trial.verify');
Route::post('/license/check', [LicenseController::class, 'check'])->name('license.check');
