<?php

namespace App\Modules\Core;

use App\Models\User;
use App\Modules\Core\Console\CreateSuperadminCommand;
use App\Modules\Core\Console\SyncPermissionsCommand;
use App\Modules\Core\Database\Seeders\CoreSeeder;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Http\Middleware\LogOutIdleStaff;
use App\Modules\Core\Http\Middleware\PlainQuery;
use App\Modules\Core\Http\Middleware\ScopeToCurrentChurch;
use App\Modules\Core\Http\Middleware\ThrottlePerPage;
use App\Modules\Core\Models\Church;
use App\Modules\Core\Models\LoginOtp;
use App\Modules\Core\Support\Branding;
use App\Modules\Core\Support\CurrentChurch;
use App\Modules\Core\Support\GoogleSignIn;
use App\Modules\Mobile\Support\MobileApi;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Http\Kernel as HttpKernelContract;
use Illuminate\Foundation\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\View;
use Illuminate\Support\Str;
use Illuminate\View\View as ViewInstance;
use Inertia\Inertia;

class CoreServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'core';
    }

    public function name(): string
    {
        return 'Cabang & Akses';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Cabang & Akses', 'route' => 'core.index', 'icon' => 'index', 'permission' => 'core.view', 'group' => 'Administrasi', 'order' => 90],
        ];
    }

    public function permissions(): array
    {
        return [
            'core.view',
            'core.churches.manage',
            'core.branding.manage',
        ];
    }

    public function seeders(): array
    {
        return [
            CoreSeeder::class,
        ];
    }

    protected function registerModule(): void
    {
        $this->app->singleton(CurrentChurch::class);

        // User lives outside the module, so its branch relation is added here.
        User::resolveRelationUsing('church', fn (User $user) => $user->belongsTo(Church::class, 'church_id', 'id', 'church'));

        if ($this->app->runningInConsole()) {
            $this->commands([SyncPermissionsCommand::class, CreateSuperadminCommand::class]);
        }
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/kelola.php'), 'core.kelola.');
        }

        // The HTTP kernel rewrites the router's groups when it is resolved, so
        // the middleware goes on the kernel's "web" group.
        // It must run before route model binding, or a URL could load a
        // record of another branch before the scope is switched on.
        $scope = fn (HttpKernel $kernel) => $kernel
            ->pushMiddleware(PlainQuery::class)
            ->appendMiddlewareToGroup('web', ScopeToCurrentChurch::class)
            ->appendMiddlewareToGroup('web', LogOutIdleStaff::class)
            ->addToMiddlewarePriorityBefore(SubstituteBindings::class, ScopeToCurrentChurch::class);

        if ($this->app->resolved(HttpKernelContract::class)) {
            $scope($this->app->make(HttpKernelContract::class));
        } else {
            $this->app->afterResolving(HttpKernelContract::class, $scope);
        }

        $this->app->bind(ThrottleRequests::class, ThrottlePerPage::class);
        $this->configureOtpLimits();
        $this->limitPasswordResets();

        // Whether the sign-in pages show "Masuk dengan Google".
        Inertia::share('googleSignIn', fn (): bool => GoogleSignIn::enabled());

        // Daily clean-up of expired sign-in codes (needs the scheduler cron).
        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('model:prune', ['--model' => [LoginOtp::class]])->daily();
        });

        // Logo and tab icon of the branch, for every page and the HTML head.
        Inertia::share('site', fn () => Branding::for(request()->user()));
        View::composer('app', fn (ViewInstance $view) => $view->with('faviconUrl', Branding::for(request()->user())['faviconUrl']));

        // Superadmin works across branches and passes every check (PRD 4.2).
        Gate::before(fn ($user) => $user instanceof User && $user->hasRole(Role::Superadmin->value) ? true : null);
    }

    /**
     * Rate limits for email sign-in codes (PRD 4.4, 4.13): per email and per
     * IP for sending, per IP for guessing.
     */
    /**
     * Fortify's own pages for a forgotten password have no limit: anyone
     * could send emails to every member, or keep trying reset links.
     */
    private function limitPasswordResets(): void
    {
        $email = fn (Request $request): string => Str::lower(is_string($request->input('email')) ? $request->input('email') : '');

        RateLimiter::for('password-mail', fn (Request $request) => [
            Limit::perMinutes(10, 3)->by('password-mail:'.$email($request)),
            Limit::perHour(10)->by('password-mail-ip:'.$request->ip()),
        ]);
        RateLimiter::for('password-reset', fn (Request $request) => [
            Limit::perMinutes(10, 6)->by('password-reset:'.$email($request)),
            Limit::perMinute(10)->by('password-reset-ip:'.$request->ip()),
        ]);

        $this->app->booted(function (): void {
            if ($this->app->routesAreCached()) {
                return; // The cached routes already have it.
            }

            Route::getRoutes()->refreshNameLookups();
            Route::getRoutes()->getByName('password.email')?->middleware('throttle:password-mail');
            Route::getRoutes()->getByName('password.update')?->middleware('throttle:password-reset');
        });
    }

    private function configureOtpLimits(): void
    {
        $config = config('modules.core.otp');

        RateLimiter::for('otp-send', fn (Request $request) => [
            Limit::perMinutes(10, (int) $config['per_email_per_10_minutes'])->by('otp-email:'.Str::lower(is_string($request->input('email')) ? $request->input('email') : '')),
            Limit::perHour((int) $config['per_ip_per_hour'])->by('otp-ip:'.$request->ip()),
        ]);

        RateLimiter::for('otp-verify', fn (Request $request) => Limit::perMinute((int) $config['verify_per_minute'])->by('otp-verify:'.$request->ip()));
    }
}
