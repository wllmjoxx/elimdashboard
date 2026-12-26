<?php

namespace App\Modules\Guard;

use App\Modules\Guard\Console\CheckDomain;
use App\Modules\Guard\Console\CheckFiles;
use App\Modules\Guard\Support\Guard;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Console\Scheduling\Schedule;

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

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->call(fn () => app(Guard::class)->beat())->name('guard:beat')->everyMinute();
            $schedule->command('guard:check')->hourlyAt(25)->withoutOverlapping(30);
            $schedule->command('guard:domain')->hourlyAt(50)->withoutOverlapping(30);
        });
    }
}
