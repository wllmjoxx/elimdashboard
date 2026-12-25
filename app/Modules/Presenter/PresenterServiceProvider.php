<?php

namespace App\Modules\Presenter;

use App\Models\User;
use App\Modules\Presenter\Console\MakeKeyCommand;
use App\Modules\Presenter\Console\SetStaffCommand;
use App\Modules\Presenter\Models\Code;
use App\Modules\Presenter\Models\Setting;
use App\Modules\Presenter\Support\Access;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

/**
 * Trials, subscriptions and free branch licenses of the Elim Presenter
 * desktop app: the admin pages, the package page for customers and the API
 * the app talks to.
 */
class PresenterServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'presenter';
    }

    public function name(): string
    {
        return 'Elim Presenter';
    }

    /**
     * 'presenter.view' is a Gate defined below and deliberately not listed in
     * permissions(): the Admin role is given every listed permission.
     */
    public function navigation(): array
    {
        $item = fn (string $title, string $route, int $order) => [
            'title' => $title, 'route' => $route, 'icon' => 'index', 'permission' => 'presenter.view',
            'group' => 'Administrasi', 'order' => $order, 'parent' => 'Elim Presenter',
        ];

        return [
            $item('Pelanggan', 'presenter.index', 100),
            $item('Lisensi Cabang', 'presenter.branches.index', 101),
            $item('Verifikasi Gereja', 'presenter.churches.index', 102),
            $item('Paket & Harga', 'presenter.plans.index', 103),
            $item('Pembayaran', 'presenter.payments', 104),
            $item('Pengaturan', 'presenter.settings.index', 105),
        ];
    }

    protected function registerModule(): void
    {
        $this->app->scoped('presenter.settings', fn () => Setting::stored());

        if ($this->app->runningInConsole()) {
            $this->commands([SetStaffCommand::class, MakeKeyCommand::class]);
        }
    }

    protected function bootModule(): void
    {
        Gate::define('presenter.view', fn (User $user) => $this->app->make(Access::class)->canView($user));

        $this->configureRateLimits();

        if (! $this->app->routesAreCached()) {
            Route::prefix('api/presenter/v1')
                ->name('presenter.api.')
                ->middleware('throttle:presenter-api')
                ->group($this->path('routes/api.php'));
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('model:prune', ['--model' => [Code::class]])->daily();
        });
    }

    private function configureRateLimits(): void
    {
        RateLimiter::for('presenter-api', fn (Request $request) => Limit::perMinute(60)->by('presenter-api:'.$request->ip()));

        // Every accepted request sends an email.
        RateLimiter::for('presenter-trial', fn (Request $request) => [
            Limit::perMinutes(10, 3)->by('presenter-trial-email:'.Str::lower(is_string($request->input('email')) ? $request->input('email') : '')),
            Limit::perHour(10)->by('presenter-trial-ip:'.$request->ip()),
        ]);

        RateLimiter::for('presenter-code', fn (Request $request) => Limit::perMinutes(10, 10)->by('presenter-code:'.$request->user()?->id));
    }
}
