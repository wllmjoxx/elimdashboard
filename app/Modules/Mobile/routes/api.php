<?php

use App\Modules\Mobile\Http\Controllers\AuthController;
use App\Modules\Mobile\Http\Controllers\ContentController;
use App\Modules\Mobile\Http\Controllers\CrashController;
use App\Modules\Mobile\Http\Controllers\DeviceController;
use App\Modules\Mobile\Http\Controllers\NotificationController;
use App\Modules\Mobile\Http\Controllers\PrayerController;
use App\Modules\Mobile\Http\Controllers\ProfileController;
use App\Modules\Mobile\Http\Controllers\Staff\ApprovalController;
use App\Modules\Mobile\Http\Controllers\Staff\DashboardController;
use App\Modules\Mobile\Http\Controllers\Staff\PrayerTeamController;
use App\Modules\Mobile\Http\Controllers\TestimonyController;
use App\Modules\Mobile\Http\Middleware\RequireMobileUser;
use Illuminate\Support\Facades\Route;

// JSON API for the mobile app, mounted at /api/v1 by MobileServiceProvider
// (bearer-token guard, branch scoping, rate limit). Route names start with
// "mobile.". Routes of a disabled module are left out.

$enabled = fn (string $module) => (bool) config("modules.{$module}.enabled", true);

Route::get('/config', [ContentController::class, 'config'])->name('config');
Route::get('/home', [ContentController::class, 'home'])->middleware('cache.headers:private;max_age=30;etag')->name('home');

Route::middleware('cache.headers:private;max_age=60;etag')->controller(ContentController::class)->group(function () use ($enabled) {
    if ($enabled('devotionals')) {
        Route::get('/devotionals', 'devotionals')->name('devotionals.index');
        Route::get('/devotionals/{slug}', 'devotional')->where('slug', '[a-z0-9-]+')->name('devotionals.show');
    }

    if ($enabled('events')) {
        Route::get('/events', 'events')->name('events.index');
        Route::get('/events/{slug}', 'event')->where('slug', '[a-z0-9-]+')->name('events.show');
    }

    if ($enabled('announcements')) {
        Route::get('/announcements', 'announcements')->name('announcements.index');
        Route::get('/announcements/{slug}', 'announcement')->where('slug', '[a-z0-9-]+')->name('announcements.show');
    }

    if ($enabled('gallery')) {
        Route::get('/gallery', 'albums')->name('gallery.index');
        Route::get('/gallery/{slug}', 'album')->where('slug', '[a-z0-9-]+')->name('gallery.show');
    }

    if ($enabled('landing')) {
        Route::get('/pages/{page}', 'page')->whereIn('page', ['about', 'schedule', 'contact', 'privacy'])->name('pages.show');
    }
});

// Signing in: password, email code (PRD 4.4), two-factor, registration.
Route::prefix('auth')->name('auth.')->controller(AuthController::class)->group(function () use ($enabled) {
    Route::post('/login', 'login')->middleware('throttle:mobile-login')->name('login');
    Route::post('/otp', 'sendCode')->middleware('throttle:otp-send')->name('otp.send');
    Route::post('/otp/verify', 'verifyCode')->middleware('throttle:otp-verify')->name('otp.verify');
    Route::post('/google', 'google')->middleware('throttle:mobile-login')->name('google');
    Route::post('/two-factor', 'twoFactor')->middleware('throttle:mobile-login')->name('two-factor');

    if ($enabled('members')) {
        Route::post('/register', 'register')->middleware('throttle:6,1')->name('register');
    }

    Route::middleware(RequireMobileUser::class)->group(function () {
        Route::get('/me', 'me')->name('me');
        Route::post('/logout', 'logout')->name('logout');
    });
});

// Push notifications: guests may register a phone too.
Route::put('/device', [DeviceController::class, 'update'])->middleware('throttle:mobile-devices')->name('device.update');
// A page of the app broke.
Route::post('/galat', CrashController::class)->middleware('throttle:10,60')->name('crash');

Route::delete('/device', [DeviceController::class, 'destroy'])->name('device.destroy');

if ($enabled('testimonies')) {
    Route::get('/testimonies', [TestimonyController::class, 'index'])->name('testimonies.index');
    Route::post('/testimonies', [TestimonyController::class, 'store'])->middleware('throttle:testimony-form')->name('testimonies.store');
}

if ($enabled('prayer')) {
    Route::get('/prayer/form', [PrayerController::class, 'form'])->name('prayer.form');
    Route::post('/prayer', [PrayerController::class, 'store'])->middleware('throttle:prayer-form')->name('prayer.store');
    Route::get('/prayer/history', [PrayerController::class, 'history'])->middleware(RequireMobileUser::class)->name('prayer.history');
}

Route::middleware(RequireMobileUser::class)->group(function () use ($enabled) {
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/notifications/read', [NotificationController::class, 'read'])->name('notifications.read');

    if ($enabled('members')) {
        Route::get('/profile', [ProfileController::class, 'show'])->name('profile.show');
        Route::post('/profile', [ProfileController::class, 'update'])->name('profile.update');
        Route::get('/profile/photo', [ProfileController::class, 'photo'])->name('profile.photo');
        Route::post('/profile/deletion', [ProfileController::class, 'requestDeletion'])->name('profile.deletion');
        Route::delete('/profile/deletion', [ProfileController::class, 'cancelDeletion'])->name('profile.deletion.cancel');
    }

    // Staff tools that are handy on a phone.
    Route::prefix('staff')->name('staff.')->group(function () use ($enabled) {
        Route::get('/dashboard', DashboardController::class)->name('dashboard');

        if ($enabled('prayer')) {
            Route::get('/prayer', [PrayerTeamController::class, 'index'])->name('prayer.index');
            Route::post('/prayer/{prayerRequest}/status', [PrayerTeamController::class, 'updateStatus'])->name('prayer.status');
        }

        if ($enabled('members')) {
            Route::get('/members', [ApprovalController::class, 'index'])->name('members.index');
            Route::get('/members/{member}/photo', [ApprovalController::class, 'photo'])->name('members.photo');
            Route::post('/members/{member}/approve', [ApprovalController::class, 'approve'])->name('members.approve');
            Route::post('/members/{member}/reject', [ApprovalController::class, 'reject'])->name('members.reject');
            Route::post('/members/{member}/request-info', [ApprovalController::class, 'requestInfo'])->name('members.request-info');
        }
    });
});
