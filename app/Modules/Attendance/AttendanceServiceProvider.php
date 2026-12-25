<?php

namespace App\Modules\Attendance;

use App\Modules\Attendance\Console\SendReminders;
use App\Modules\Attendance\Support\CheckIns;
use App\Modules\Attendance\Support\Reminders;
use App\Modules\Mobile\Support\MobileApi;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Console\Scheduling\Schedule;

/**
 * Absensi: check-in at church (GPS within the radius or church WiFi),
 * "Konfirmasi hadir" confirmations and reminders. Builds on Jadwal Pelayanan.
 */
class AttendanceServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'attendance';
    }

    public function name(): string
    {
        return 'Absensi';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Absen', 'route' => 'attendance.mine', 'icon' => 'mine', 'group' => 'Pelayanan', 'portal' => 'pelayanan', 'order' => 30],
            ['title' => 'Lokasi Absen', 'route' => 'attendance.sites', 'icon' => 'sites', 'permission' => 'attendance.manage', 'group' => 'Administrasi', 'order' => 75],
        ];
    }

    public function permissions(): array
    {
        return ['attendance.manage'];
    }

    protected function registerModule(): void
    {
        $this->app->scoped(CheckIns::class);
        $this->app->scoped(Reminders::class);

        if ($this->app->runningInConsole()) {
            $this->commands([SendReminders::class]);
        }
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/kelola.php'), 'attendance.kelola.');
        }

        if (class_exists(MobileApi::class)) {
            MobileApi::routes($this->path('routes/api.php'), 'attendance.api.');
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('attendance:remind')->everyFifteenMinutes()->withoutOverlapping();
        });
    }
}
