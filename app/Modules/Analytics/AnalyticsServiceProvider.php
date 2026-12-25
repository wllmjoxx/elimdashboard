<?php

namespace App\Modules\Analytics;

use App\Modules\Analytics\Console\PruneVisits;
use App\Modules\Analytics\Console\UpdateGeo;
use App\Modules\Analytics\Http\Controllers\AnalyticsController;
use App\Modules\Analytics\Support\Geo;
use App\Modules\Mobile\Http\Middleware\UseMobileGuard;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Route;

/**
 * Statistik Pengunjung: who is on the website and the app now, and how
 * visits develop. Counted without cookies; IP addresses are not kept.
 */
class AnalyticsServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'analytics';
    }

    public function name(): string
    {
        return 'Statistik Pengunjung';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Statistik Pengunjung', 'route' => 'analytics.index', 'icon' => 'index', 'permission' => 'analytics.view', 'group' => 'Administrasi', 'order' => 94],
        ];
    }

    public function permissions(): array
    {
        return [
            'analytics.view',
        ];
    }

    protected function bootModule(): void
    {
        // The app's visits, signed in or not.
        if ((bool) config('modules.mobile.enabled', false) && ! $this->app->routesAreCached()) {
            Route::post('/api/v1/kunjungan', [AnalyticsController::class, 'appBeat'])
                ->middleware([UseMobileGuard::class, 'throttle:mobile-api'])
                ->name('analytics.app-beat');
        }

        if ($this->app->runningInConsole()) {
            $this->commands([PruneVisits::class, UpdateGeo::class]);
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('analytics:prune')->dailyAt('19:20');
            $schedule->command('analytics:update-geo')->monthlyOn(3, '18:10');
            // A new server gets its first copy by itself.
            $schedule->command('analytics:update-geo')->hourlyAt(40)->when(fn (): bool => ! app(Geo::class)->ready())->withoutOverlapping(30);
        });
    }
}
