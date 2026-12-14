<?php

namespace App\Http\Middleware;

use App\Support\Modules\ModuleRegistry;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
            // Sidebar items contributed by app/Modules/* (see ModuleServiceProvider::navigation()).
            'navigation' => fn () => $request->user()
                ? app(ModuleRegistry::class)->navigation($request->user(), $this->portal($request))
                : [],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * The portal chosen after sign-in ("jemaat", "pelayanan", "staf"), if any.
     */
    private function portal(Request $request): ?string
    {
        $portal = $request->hasSession() ? $request->session()->get('portal') : null;

        return is_string($portal) ? $portal : null;
    }
}
