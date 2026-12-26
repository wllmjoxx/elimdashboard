<?php

namespace App\Modules\Prayer;

use App\Modules\Core\Notifications\StaffAlert;
use App\Modules\Core\Support\SentForms;
use App\Modules\Core\Support\StaffAlerts;
use App\Modules\Mobile\Support\MobileApi;
use App\Modules\Prayer\Database\Seeders\PrayerSeeder;
use App\Modules\Prayer\Enums\PrayerStatus;
use App\Modules\Prayer\Models\PrayerRequest;
use App\Modules\Prayer\Policies\PrayerRequestPolicy;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;

class PrayerServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'prayer';
    }

    public function name(): string
    {
        return 'Doa Mingguan';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Doa Mingguan', 'route' => 'prayer.index', 'icon' => 'index', 'permission' => 'prayer.view', 'group' => 'Pelayanan', 'order' => 40],
            ['title' => 'Riwayat Doa', 'route' => 'prayer.history', 'icon' => 'history', 'group' => 'Akun', 'order' => 210],
        ];
    }

    public function permissions(): array
    {
        return [
            'prayer.view',
            'prayer.mark',
            'prayer.export',
            'prayer.delete',
        ];
    }

    public function dashboardCards(): array
    {
        $thisWeek = fn () => PrayerRequest::query()->whereDate('week_start', PrayerRequest::currentWeekStart()->toDateString());

        return [
            [
                'key' => 'prayer.week',
                'title' => 'Doa minggu ini',
                'description' => 'Pokok doa yang masuk sejak Senin',
                'value' => fn () => $thisWeek()->count(),
                'route' => 'prayer.index',
                'icon' => 'index',
                'permission' => 'prayer.view',
                'order' => 20,
            ],
            [
                'key' => 'prayer.new',
                'title' => 'Belum didoakan',
                'description' => 'Pokok doa minggu ini yang masih baru',
                'value' => fn () => $thisWeek()->where('status', PrayerStatus::New->value)->count(),
                'route' => 'prayer.index',
                'query' => ['status' => PrayerStatus::New->value],
                'icon' => 'index',
                'permission' => 'prayer.mark',
                'highlight' => true,
                'order' => 25,
            ],
            [
                'key' => 'prayer.mine',
                'title' => 'Pokok doa saya',
                'description' => 'Yang pernah Anda kirim lewat Form Doa',
                'value' => fn () => PrayerRequest::query()->withoutGlobalScopes()->where('user_id', auth()->id())->count(),
                'route' => 'prayer.history',
                'icon' => 'history',
                'order' => 90,
            ],
        ];
    }

    public function sitemap(): iterable
    {
        yield ['loc' => route('landing.prayer')];
    }

    public function seeders(): array
    {
        return [
            PrayerSeeder::class,
        ];
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/api.php'), 'prayer.api.');
        }

        Gate::policy(PrayerRequest::class, PrayerRequestPolicy::class);

        // Only the category: names and what to pray for stay encrypted.
        PrayerRequest::created(function (PrayerRequest $prayer): void {
            StaffAlerts::send('prayer.view', $prayer->church_id, new StaffAlert(
                'Pokok doa baru',
                "Kategori {$prayer->category->label()}.",
                route('prayer.index'),
                '/kelola/doa',
            ), $prayer->user_id);
        });
        $this->loadViewsFrom($this->path('resources/views'), 'prayer');

        // Guests: a few per hour per IP on top of the captcha. Members are
        // also held to the weekly limit in StorePrayerRequest (PRD 4.6).
        RateLimiter::for('prayer-form', fn (Request $request) => $request->user()
            ? Limit::perHour(30)->by('prayer-user:'.$request->user()->id)
            : [
                SentForms::perHour((int) config('modules.prayer.guest_hourly_limit'), 'prayer-ip:'.$request->ip()),
                Limit::perHour((int) config('modules.prayer.guest_hourly_tries'))->by('prayer-tries:'.$request->ip()),
            ]);
    }
}
