<?php

namespace App\Modules\Backup;

use App\Modules\Backup\Console\BackupDatabase;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Console\Scheduling\Schedule;

/**
 * Cadangan Database: every six hours a copy, locked with a password, on the
 * server and by email. No pages; see deploy/BACKUP.md.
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

    protected function bootModule(): void
    {
        if ($this->app->runningInConsole()) {
            $this->commands([BackupDatabase::class]);
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            // 00.10, 06.10, 12.10 and 18.10 WIB.
            $schedule->command('backup:database')
                ->cron('10 5,11,17,23 * * *')
                ->timezone('UTC')
                ->when(fn (): bool => filled(config('modules.backup.password')))
                ->withoutOverlapping(60);
        });
    }
}
