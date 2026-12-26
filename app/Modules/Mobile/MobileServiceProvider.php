<?php

namespace App\Modules\Mobile;

use App\Modules\Announcements\Models\Announcement;
use App\Modules\Core\Http\Middleware\ScopeToCurrentChurch;
use App\Modules\Devotionals\Models\Devotional;
use App\Modules\Events\Models\Event;
use App\Modules\Landing\Models\SiteSection;
use App\Modules\Mobile\Console\PushScheduledContent;
use App\Modules\Mobile\Http\Middleware\UseMobileGuard;
use App\Modules\Mobile\Models\MobileToken;
use App\Modules\Mobile\Notifications\ExpoChannel;
use App\Modules\Mobile\Support\MobileTokens;
use App\Modules\Mobile\Support\PushAnnouncer;
use App\Modules\Prayer\Models\PrayerRequest;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Http\Kernel as HttpKernelContract;
use Illuminate\Foundation\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;

/**
 * JSON API for the GGP Elim mobile app (/api/v1) and its push notifications.
 * Reuses the other modules' models, feeds, policies and form requests; the
 * web panel stays the place where content is written.
 */
class MobileServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'mobile';
    }

    public function name(): string
    {
        return 'Aplikasi Mobile';
    }

    protected function registerModule(): void
    {
        $this->app->singleton(MobileTokens::class);
        $this->app->singleton(PushAnnouncer::class);

        if ($this->app->runningInConsole()) {
            $this->commands([PushScheduledContent::class]);
        }
    }

    protected function bootModule(): void
    {
        $priority = fn (HttpKernel $kernel) => $kernel->addToMiddlewarePriorityBefore(ScopeToCurrentChurch::class, UseMobileGuard::class);

        if ($this->app->resolved(HttpKernelContract::class)) {
            $priority($this->app->make(HttpKernelContract::class));
        } else {
            $this->app->afterResolving(HttpKernelContract::class, $priority);
        }

        if (! $this->app->routesAreCached()) {
            Route::prefix('api/v1')
                ->name('mobile.')
                ->middleware([UseMobileGuard::class, ScopeToCurrentChurch::class, 'throttle:mobile-api', SubstituteBindings::class])
                ->group($this->path('routes/api.php'));
        }

        Notification::extend('expo', fn ($app) => $app->make(ExpoChannel::class));

        $this->configureRateLimits();
        $this->listenForContent();

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('mobile:push-scheduled')
                ->dailyAt((string) config('modules.mobile.push.daily_at'))
                ->timezone((string) config('modules.mobile.push.timezone'));
            $schedule->command('model:prune', ['--model' => [MobileToken::class]])->daily();
        });
    }

    private function configureRateLimits(): void
    {
        $limits = config('modules.mobile.rate_limit');

        RateLimiter::for('mobile-api', fn (Request $request) => match (true) {
            $request->routeIs('analytics.app-beat') => Limit::perMinute((int) $limits['visits_per_minute'])->by('mobile-visits:'.$request->ip()),
            $request->user() !== null => Limit::perMinute((int) $limits['per_minute'])->by('mobile-user:'.$request->user()->getAuthIdentifier()),
            default => Limit::perMinute((int) $limits['guests_per_minute'])->by('mobile-ip:'.$request->ip()),
        });

        RateLimiter::for('mobile-login', function (Request $request) use ($limits): array {
            $email = Str::transliterate(Str::lower(is_string($request->input('email')) ? $request->input('email') : ''));

            if ($email !== '') {
                return [
                    Limit::perMinute((int) $limits['login_per_minute'])->by('mobile-login:'.$email.'|'.$request->ip()),
                    Limit::perHour(30)->by('login-account:'.$email),
                ];
            }

            // One sign-in under way: its two-factor code cannot be guessed.
            $challenge = is_string($request->input('challenge')) ? $request->input('challenge') : '';

            return [
                Limit::perMinute((int) $limits['login_per_minute_per_ip'])->by('mobile-login-ip:'.$request->ip()),
                ...($challenge === '' ? [] : [Limit::perMinute((int) $limits['login_per_minute'])->by('mobile-login:'.sha1($challenge))]),
            ];
        });

        RateLimiter::for('mobile-devices', fn (Request $request) => Limit::perHour((int) $limits['devices_per_hour'])
            ->by('mobile-devices:'.$request->ip()));
    }

    /**
     * Content from other modules becomes push messages (module communication
     * through model events, see CONTRIBUTING.md).
     */
    private function listenForContent(): void
    {
        $announce = fn (string $method) => fn ($model) => $this->app->make(PushAnnouncer::class)->{$method}($model);

        if (class_exists(Devotional::class) && config('modules.devotionals.enabled', true)) {
            Devotional::saved($announce('devotional'));
        }

        if (class_exists(Announcement::class) && config('modules.announcements.enabled', true)) {
            Announcement::saved($announce('announcement'));
        }

        if (class_exists(Event::class) && config('modules.events.enabled', true)) {
            Event::saved($announce('event'));
        }

        if (class_exists(PrayerRequest::class) && config('modules.prayer.enabled', true)) {
            PrayerRequest::updated($announce('prayer'));
        }

        if (class_exists(SiteSection::class)) {
            SiteSection::saved($announce('live'));
        }
    }
}
