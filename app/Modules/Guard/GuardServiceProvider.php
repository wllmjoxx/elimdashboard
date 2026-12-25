<?php

namespace App\Modules\Guard;

use App\Modules\Guard\Console\CheckFiles;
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

    protected function bootModule(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([CheckFiles::class]);
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('guard:check')->hourlyAt(25)->withoutOverlapping(30);
        });
    }
}
