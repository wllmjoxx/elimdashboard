<?php

namespace App\Modules\Kpi;

use App\Modules\Kpi\Support\KpiNotes;
use App\Modules\Kpi\Support\KpiReport;
use App\Modules\Mobile\Support\MobileApi;
use App\Support\Modules\ModuleServiceProvider;

/**
 * Laporan KPI: a monthly score per servant from attendance, izin and the
 * leaders' notes, with weights each team sets. Leaders decide; nothing is
 * paid or decided here. Builds on Jadwal Pelayanan and Absensi.
 */
class KpiServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'kpi';
    }

    public function name(): string
    {
        return 'Laporan KPI';
    }

    protected function registerModule(): void
    {
        $this->app->scoped(KpiReport::class);
        $this->app->scoped(KpiNotes::class);
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::routes($this->path('routes/api.php'), 'kpi.api.');
        }
    }
}
