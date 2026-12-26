<?php

namespace App\Modules\Backup;

use App\Modules\Backup\Console\BackupDatabase;
use App\Modules\Backup\Support\Plan;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Console\Scheduling\Schedule;

/**
 * Cadangan Database: every few hours a copy, locked with a password, on the
 * server and by email. See deploy/BACKUP.md.
 */
class BackupServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'backup';
    }

    public function name(): string
    {
        return 'Cadangan Database';
    }

    public function permissions(): array
    {
        // Superadmin and Admin only: a copy holds the data of everyone.
        return ['backup.manage'];
    }

    protected function bootModule(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([BackupDatabase::class]);
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            // Every hour is looked at; Plan says which ones count.
            $schedule->command('backup:database --automatic')
                ->hourlyAt(Plan::MINUTE)
                ->when(fn (): bool => filled(config('modules.backup.password')) && Plan::isNow())
                ->withoutOverlapping(60);
        });
    }
}
