<?php

use App\Modules\Teams\Http\Controllers\InviteController;
use App\Modules\Teams\Http\Controllers\PeopleController;
use App\Modules\Teams\Http\Controllers\PortalController;
use App\Modules\Teams\Http\Controllers\ServiceController;
use App\Modules\Teams\Http\Controllers\TeamController;
use App\Modules\Teams\Http\Controllers\TeamsController;
use App\Modules\Teams\Http\Middleware\RequireServiceAccess;
use Illuminate\Support\Facades\Route;

// Routes of the Tim Pelayan module. Loaded with the "web" middleware group.
// Keep every route name under the "teams." prefix.

// "Gabung tim" from the invitation email (signed, expiring).
Route::middleware(['guest', 'signed', 'throttle:6,1'])
    ->controller(InviteController::class)
    ->prefix('gabung-tim/{invite}')
    ->group(function () {
        Route::get('/', 'create')->name('teams.invite');
        Route::post('/', 'store')->name('teams.invite.store');
    });

Route::middleware(['auth', 'verified', 'throttle:service'])->group(function () {
    // "Masuk sebagai" Jemaat / Pelayanan / Staf.
    Route::get('/akses', [PortalController::class, 'create'])->name('teams.portal');
    Route::post('/akses', [PortalController::class, 'store'])->name('teams.portal.store');

    // Superadmin/Admin: bidang and teams.
    Route::middleware('can:teams.manage')
        ->prefix('admin/tim')
        ->name('teams.')
        ->controller(TeamsController::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::post('/', 'store')->name('store');
            Route::put('/{team}', 'update')->name('update');
            Route::post('/bidang', 'storeDivision')->name('divisions.store');
            Route::put('/bidang/{division}', 'updateDivision')->name('divisions.update');
            Route::delete('/bidang/{division}', 'destroyDivision')->name('divisions.destroy');
        });

    // "Peran" on the Jemaat page.
    Route::middleware('can:teams.manage')
        ->prefix('admin/peran')
        ->name('teams.people.')
        ->controller(PeopleController::class)
        ->group(function () {
            Route::get('/', 'index')->name('index');
            Route::get('/calon', 'candidates')->name('candidates');
            Route::post('/', 'store')->middleware('throttle:service-mail')->name('store');
            Route::delete('/', 'destroy')->middleware('throttle:service-mail')->name('destroy');
        });

    // Pelayanan portal.
    Route::prefix('pelayanan')->name('teams.')->group(function () {
        Route::middleware(RequireServiceAccess::class)->group(function () {
            Route::get('/', [ServiceController::class, 'home'])->name('home');
            Route::get('/profil', [ServiceController::class, 'profile'])->name('profile');
        });

        // Team pages check access per team (Admin and Kepala Bidang included).
        Route::controller(TeamController::class)
            ->prefix('tim/{team}')
            ->scopeBindings()
            ->group(function () {
                Route::get('/', 'show')->name('show');
                Route::get('/anggota/calon', 'candidates')->name('members.candidates');
                Route::post('/anggota', 'addMembers')->middleware('throttle:service-mail')->name('members.store');
                Route::put('/anggota/{member}', 'updateMember')->name('members.update');
                Route::post('/anggota/{member}/undang-ulang', 'resendInvite')->middleware('throttle:service-mail')->name('members.resend');
                Route::delete('/anggota/{member}', 'removeMember')->name('members.destroy');
                Route::post('/peran', 'storeRole')->name('roles.store');
                Route::put('/peran/{role}', 'updateRole')->name('roles.update');
                Route::post('/peran/{role}/tinjau', 'reviewRole')->middleware('throttle:service-mail')->name('roles.review');
                Route::delete('/peran/{role}', 'destroyRole')->name('roles.destroy');
                Route::put('/akses-pengurus', 'officerAccess')->name('officer-access');
            });
    });
});
