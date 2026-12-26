<?php

namespace App\Modules\Testimonies;

use App\Modules\Core\Notifications\StaffAlert;
use App\Modules\Core\Support\SentForms;
use App\Modules\Core\Support\StaffAlerts;
use App\Modules\Mobile\Support\MobileApi;
use App\Modules\Testimonies\Database\Seeders\TestimoniesSeeder;
use App\Modules\Testimonies\Enums\TestimonyStatus;
use App\Modules\Testimonies\Models\Testimony;
use App\Modules\Testimonies\Policies\TestimonyPolicy;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;

class TestimoniesServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'testimonies';
    }

    public function name(): string
    {
        return 'Kesaksian';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Kesaksian', 'route' => 'testimonies.index', 'icon' => 'index', 'permission' => 'testimonies.moderate', 'group' => 'Pelayanan', 'order' => 50],
        ];
    }

    public function permissions(): array
    {
        return [
            'testimonies.view',
            'testimonies.moderate',
        ];
    }

    public function dashboardCards(): array
    {
        return [
            [
                'key' => 'testimonies.pending',
                'title' => 'Kesaksian menunggu moderasi',
                'description' => 'Target moderasi '.config('modules.testimonies.moderation_hours').' jam',
                'value' => fn () => Testimony::query()->where('status', TestimonyStatus::Pending->value)->count(),
                'route' => 'testimonies.index',
                'icon' => 'index',
                'permission' => 'testimonies.moderate',
                'highlight' => true,
                'order' => 30,
            ],
        ];
    }

    public function sitemap(): iterable
    {
        yield ['loc' => route('testimonies.public.index')];
    }

    public function seeders(): array
    {
        return [
            TestimoniesSeeder::class,
        ];
    }

    protected function bootModule(): void
    {
        if (class_exists(MobileApi::class)) {
            MobileApi::webRoutes($this->path('routes/api.php'), 'testimonies.api.');
        }

        Gate::policy(Testimony::class, TestimonyPolicy::class);

        // Says nothing about who sent it: testimonies are anonymous.
        Testimony::created(function (Testimony $testimony): void {
            if ($testimony->status === TestimonyStatus::Pending) {
                StaffAlerts::send('testimonies.moderate', $testimony->church_id, new StaffAlert(
                    'Kesaksian baru',
                    'Satu kesaksian menunggu ditinjau.',
                    route('testimonies.index'),
                    '/kelola/kesaksian',
                ));
            }
        });

        // The limiter stores only a hash of the key in the cache, and it
        // expires with the window: a short-lived IP hash (PRD 4.7). The IP is
        // hashed here as well so even the cache key holds no plain address.
        RateLimiter::for('testimony-form', function (Request $request): array {
            $from = hash_hmac('sha256', (string) $request->ip(), (string) config('app.key'));

            return [
                SentForms::perHour((int) config('modules.testimonies.hourly_limit'), 'testimony:'.$from),
                Limit::perHour((int) config('modules.testimonies.hourly_tries'))->by('testimony-tries:'.$from),
            ];
        });
    }
}
