<?php

namespace App\Modules\Schedules;

use App\Modules\Mobile\Support\MobileApi;
use App\Modules\Schedules\Database\Seeders\SchedulesSeeder;
use App\Modules\Schedules\Support\Conflicts;
use App\Modules\Schedules\Support\Leaves;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Schedules\Support\Swaps;
use App\Support\Modules\ModuleServiceProvider;

/**
 * Jadwal Pelayanan: monthly schedules per team (approved by Ketua and
 * Koordinator), positions, Excel template, tukar jadwal and izin. Builds on
 * the Tim Pelayan module.
 */
class SchedulesServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'schedules';
    }

    public function name(): string
    {
        return 'Jadwal Pelayanan';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Jadwal Saya', 'route' => 'schedules.mine', 'icon' => 'mine', 'group' => 'Pelayanan', 'portal' => 'pelayanan', 'order' => 20],
            ['title' => 'Izin', 'route' => 'schedules.leaves.mine', 'icon' => 'history', 'group' => 'Pelayanan', 'portal' => 'pelayanan', 'order' => 21, 'parent' => 'Izin & Tukar'],
            ['title' => 'Request Switch Schedule', 'route' => 'schedules.swaps.mine', 'icon' => 'history', 'group' => 'Pelayanan', 'portal' => 'pelayanan', 'order' => 22, 'parent' => 'Izin & Tukar'],
        ];
    }

    protected function registerModule(): void
    {
        $this->app->scoped(Conflicts::class);
        $this->app->scoped(Rosters::class);
        $this->app->scoped(Swaps::class);
        $this->app->scoped(Leaves::class);
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/kelola.php'), 'schedules.kelola.');
        }

        if (class_exists(MobileApi::class)) {
            MobileApi::routes($this->path('routes/api.php'), 'schedules.api.');
        }
    }

    public function seeders(): array
    {
        return [
            SchedulesSeeder::class,
        ];
    }
}
