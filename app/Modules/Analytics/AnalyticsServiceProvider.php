<?php

namespace App\Modules\Analytics;

use App\Modules\Analytics\Database\Seeders\AnalyticsSeeder;
use App\Support\Modules\ModuleServiceProvider;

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
            // Add 'permission' => 'analytics.view' once roles and permissions exist.
            ['title' => 'Statistik Pengunjung', 'route' => 'analytics.index', 'icon' => 'index', 'group' => 'Menu'],
        ];
    }

    public function permissions(): array
    {
        return [
            'analytics.view',
        ];
    }

    public function seeders(): array
    {
        return [
            AnalyticsSeeder::class,
        ];
    }
}
