<?php

namespace App\Modules\AppDownload;

use App\Support\Modules\ModuleServiceProvider;

class AppDownloadServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'app-download';
    }

    public function name(): string
    {
        return 'Aplikasi HP';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Aplikasi HP', 'route' => 'app-download.index', 'icon' => 'index', 'permission' => 'app-download.manage', 'group' => 'Administrasi', 'order' => 85],
        ];
    }

    public function permissions(): array
    {
        return [
            'app-download.manage',
        ];
    }

    public function sitemap(): iterable
    {
        yield ['loc' => route('app-download.public.index')];
    }
}
