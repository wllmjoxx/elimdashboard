<?php

namespace App\Modules\Teams;

use App\Modules\Mobile\Support\MobileApi;
use App\Modules\Teams\Database\Seeders\TeamsSeeder;
use App\Modules\Teams\Http\Middleware\ChoosePortal;
use App\Modules\Teams\Support\Portals;
use App\Modules\Teams\Support\TeamAccess;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Contracts\Http\Kernel as HttpKernelContract;
use Illuminate\Foundation\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;

/**
 * Tim Pelayan: bidang, teams, members by email, custom roles and the
 * Jemaat / Pelayanan / Staf choice after sign-in. Schedules, attendance and
 * KPI reports build on these teams.
 */
class TeamsServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'teams';
    }

    public function name(): string
    {
        return 'Tim Pelayan';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Tim Pelayan', 'route' => 'teams.index', 'icon' => 'index', 'permission' => 'teams.manage', 'group' => 'Administrasi', 'order' => 70],
            ['title' => 'Beranda Pelayanan', 'route' => 'teams.home', 'icon' => 'home', 'group' => 'Pelayanan', 'portal' => Portals::SERVICE, 'order' => 10],
            ['title' => 'Profil Pelayan', 'route' => 'teams.profile', 'icon' => 'profile', 'group' => 'Pelayanan', 'portal' => Portals::SERVICE, 'order' => 90],
        ];
    }

    public function permissions(): array
    {
        return [
            'teams.manage',
        ];
    }

    public function seeders(): array
    {
        return [
            TeamsSeeder::class,
        ];
    }

    protected function registerModule(): void
    {
        $this->app->scoped(TeamAccess::class);
        $this->app->scoped(Portals::class);
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/kelola.php'), 'teams.kelola.');
        }

        $append = fn (HttpKernel $kernel) => $kernel->appendMiddlewareToGroup('web', ChoosePortal::class);

        if ($this->app->resolved(HttpKernelContract::class)) {
            $append($this->app->make(HttpKernelContract::class));
        } else {
            $this->app->afterResolving(HttpKernelContract::class, $append);
        }

        if (class_exists(MobileApi::class)) {
            MobileApi::routes($this->path('routes/api.php'), 'teams.api.');
        }

        $this->rateLimits();

        // The "Masuk sebagai" switcher in the user menu.
        Inertia::share('portals', fn () => ($user = request()->user()) ? $this->app->make(Portals::class)->for($user) : []);
        Inertia::share('portal', fn () => ($request = request())->user() ? $this->app->make(Portals::class)->current($request) : null);
    }

    /**
     * Limits shared by the Tim, Jadwal, Absensi and KPI routes.
     */
    private function rateLimits(): void
    {
        $limits = (array) config('modules.teams.rate_limits');
        $who = fn (Request $request): string => $request->user() ? 'u'.$request->user()->getAuthIdentifier() : 'ip'.$request->ip();

        RateLimiter::for('service', fn (Request $request) => $request->isMethodSafe()
            ? Limit::perMinute((int) $limits['reads_per_minute'])->by('service-read:'.$who($request))
            : Limit::perMinute((int) $limits['writes_per_minute'])->by('service-write:'.$who($request)));

        RateLimiter::for('service-mail', fn (Request $request) => [
            Limit::perMinute((int) $limits['mail_per_minute'])->by('service-mail-m:'.$who($request)),
            Limit::perDay((int) $limits['mail_per_day'])->by('service-mail-d:'.$who($request)),
        ]);

        RateLimiter::for('service-upload', fn (Request $request) => Limit::perMinute((int) $limits['uploads_per_minute'])->by('service-upload:'.$who($request)));
    }
}
