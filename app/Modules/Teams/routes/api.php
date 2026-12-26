<?php

use App\Modules\Teams\Http\Controllers\Api\ServiceApiController;
use Illuminate\Support\Facades\Route;

// App endpoints of the Tim Pelayan module, mounted under /api/v1 with the
// app's token sign-in (see MobileApi). Route names start with "teams.api.".

Route::prefix('pelayanan')->middleware('throttle:service')->controller(ServiceApiController::class)->group(function () {
    Route::get('/', 'home')->name('home');
    Route::get('/profil', 'profile')->name('profile');

    Route::prefix('tim/{team}')->scopeBindings()->group(function () {
        Route::get('/', 'show')->name('show');
        Route::get('/anggota/calon', 'candidates')->name('members.candidates');
        Route::post('/anggota/cek', 'checkEmails')->middleware('throttle:service-mail')->name('members.check');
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
