<?php

use App\Modules\Presenter\Http\Controllers\BranchesController;
use App\Modules\Presenter\Http\Controllers\ChurchChecksController;
use App\Modules\Presenter\Http\Controllers\CustomersController;
use App\Modules\Presenter\Http\Controllers\DecisionsController;
use App\Modules\Presenter\Http\Controllers\PaymentsController;
use App\Modules\Presenter\Http\Controllers\PlansController;
use App\Modules\Presenter\Http\Controllers\PublicTiersController;
use App\Modules\Presenter\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

// Routes of the Elim Presenter module. Loaded with the "web" middleware group.
// Keep every route name under the "presenter." prefix.

// Package page, opened from the app. The code in the address is the key.
Route::prefix('elimpresenter/{code}')
    ->where(['code' => '[A-Za-z0-9]{18}'])
    ->name('presenter.public.')
    ->controller(PublicTiersController::class)
    ->group(function () {
        Route::get('/tier-list', 'index')->middleware('throttle:60,1')->name('tiers');
        Route::post('/gereja', 'church')->middleware('throttle:5,10')->name('church');
        Route::post('/tagihan', 'invoice')->middleware('throttle:10,10')->name('invoice');
    });

// Changes check the person's level themselves (Support\Access): the Gate
// lets a Superadmin through everywhere.
Route::middleware(['auth', 'verified', 'can:presenter.view'])
    ->prefix('admin/presenter')
    ->name('presenter.')
    ->group(function () {
        Route::get('/', [CustomersController::class, 'index'])->name('index');
        Route::get('/pelanggan/{customer}', [CustomersController::class, 'show'])->whereNumber('customer')->name('customers.show');
        Route::post('/pelanggan/{customer}/kode', [CustomersController::class, 'key'])->whereNumber('customer')->name('customers.key');

        Route::controller(BranchesController::class)->prefix('cabang')->name('branches.')->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/daftar', 'register')->name('register');
            Route::post('/lisensi', 'store')->name('store');
            Route::post('/lisensi/{license}/cabut', 'revoke')->whereNumber('license')->name('revoke');
            Route::post('/level', 'level')->name('level');
        });

        Route::controller(DecisionsController::class)->prefix('persetujuan/{action}/{id}')->whereNumber('id')->name('decisions.')->group(function () {
            Route::post('/kode', 'code')->middleware('throttle:presenter-code')->name('code');
            Route::post('/setujui', 'approve')->middleware('throttle:20,1')->name('approve');
            Route::post('/tolak', 'reject')->name('reject');
        });

        Route::controller(ChurchChecksController::class)->prefix('verifikasi')->name('churches.')->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/{customer}/verifikasi', 'verify')->whereNumber('customer')->name('verify');
            Route::post('/{customer}/tolak', 'reject')->whereNumber('customer')->name('reject');
        });

        Route::get('/paket', [PlansController::class, 'index'])->name('plans.index');
        Route::put('/paket/{key}', [PlansController::class, 'update'])->name('plans.update');
        Route::get('/pembayaran', [PaymentsController::class, 'index'])->name('payments');
        Route::get('/pengaturan', [SettingsController::class, 'index'])->name('settings.index');
        Route::put('/pengaturan', [SettingsController::class, 'update'])->name('settings.update');
    });
