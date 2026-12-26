<?php

namespace App\Modules\Guard;

use App\Modules\ActivityLog\Events\ProbeSeen;
use App\Modules\Guard\Console\CheckDomain;
use App\Modules\Guard\Console\CheckFiles;
use App\Modules\Guard\Http\Middleware\AskVerification;
use App\Modules\Guard\Http\Middleware\TurnAway;
use App\Modules\Guard\Models\GuardedIp;
use App\Modules\Guard\Support\Guard;
use App\Modules\Guard\Support\IpGuard;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Auth\Events\Failed;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Penjaga Situs: compares the files on the server with the released ones,
 * and tells Superadmins when something was changed or slipped in.
 */
class GuardServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'guard';
    }

    public function name(): string
    {
        return 'Penjaga Situs';
    }

    public function permissions(): array
    {
        // Superadmin and Admin only: it is about the whole site.
        return ['guard.view'];
    }

    protected function bootModule(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([CheckFiles::class, CheckDomain::class]);
        }

        $this->guardAddresses();

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->call(fn () => app(Guard::class)->beat())->name('guard:beat')->everyMinute();
            $schedule->command('guard:check')->hourlyAt(25)->withoutOverlapping(30);
            $schedule->command('guard:domain')->hourlyAt(50)->withoutOverlapping(30);
            $schedule->call(fn () => GuardedIp::query()->where('until', '<', now()->subMonth())->delete())->name('guard:ips')->daily();
        });
    }

    private function guardAddresses(): void
    {
        // Read before the cookies are decrypted; it is a random number that
        // only means something to the server.
        EncryptCookies::except(IpGuard::PASS);
        RateLimiter::for('guard-verify', fn (Request $request) => Limit::perMinute(60)->by('guard-verify:'.IpGuard::key($request->ip())));

        $kernel = $this->app->make(Kernel::class);

        if (method_exists($kernel, 'pushMiddleware')) {
            $kernel->pushMiddleware(TurnAway::class);
            $kernel->appendMiddlewareToGroup('web', AskVerification::class);
        }

        Event::listen(fn (ProbeSeen $event) => rescue(fn () => $this->app->make(IpGuard::class)->probed($event->request)));
        Event::listen(function (Failed $event): void {
            $email = $event->credentials['email'] ?? null;

            if (is_string($email) && $email !== '') {
                rescue(fn () => $this->app->make(IpGuard::class)->failedSignIn(request()->ip(), $email));
            }
        });
    }
}
