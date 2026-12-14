<?php

use App\Modules\Teams\Http\Controllers\Api\ServiceApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Tim Pelayan module, mounted under /api/v1 with the
// app's token sign-in (see MobileApi). Route names start with "teams.api.".

Route::prefix('pelayanan')->controller(ServiceApiController::class)->group(function () {
    Route::get('/', 'home')->name('home');
    Route::get('/profil', 'profile')->name('profile');

    Route::prefix('tim/{team}')->scopeBindings()->group(function () {
        Route::get('/', 'show')->name('show');
        Route::post('/anggota/cek', 'checkEmails')->name('members.check');
        Route::post('/anggota', 'addMembers')->name('members.store');
        Route::put('/anggota/{member}', 'updateMember')->name('members.update');
        Route::delete('/anggota/{member}', 'removeMember')->name('members.destroy');
        Route::post('/peran', 'storeRole')->name('roles.store');
        Route::put('/peran/{role}', 'updateRole')->name('roles.update');
        Route::post('/peran/{role}/tinjau', 'reviewRole')->name('roles.review');
        Route::delete('/peran/{role}', 'destroyRole')->name('roles.destroy');
        Route::put('/akses-pengurus', 'officerAccess')->name('officer-access');
    });
});
