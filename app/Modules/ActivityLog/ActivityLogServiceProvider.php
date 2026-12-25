<?php

namespace App\Modules\ActivityLog;

use App\Models\User;
use App\Modules\ActivityLog\Console\PruneActivityLog;
use App\Modules\ActivityLog\Http\Middleware\RecordThreats;
use App\Modules\ActivityLog\Support\Alarm;
use App\Modules\ActivityLog\Support\Recorder;
use App\Support\Modules\ModuleServiceProvider;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Event;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;
use Spatie\Permission\Contracts\Role;
use Spatie\Permission\Events\RoleAttachedEvent;
use Spatie\Permission\Events\RoleDetachedEvent;
use Spatie\Permission\Models\Role as RoleModel;

class ActivityLogServiceProvider extends ModuleServiceProvider
{
    public function key(): string
    {
        return 'activity-log';
    }

    public function name(): string
    {
        return 'Riwayat Aktivitas';
    }

    public function navigation(): array
    {
        return [
            ['title' => 'Riwayat Aktivitas', 'route' => 'activity-log.index', 'icon' => 'index', 'permission' => 'activity-log.view', 'group' => 'Administrasi', 'order' => 95],
        ];
    }

    public function permissions(): array
    {
        return [
            'activity-log.view',
        ];
    }

    protected function registerModule(): void
    {
        // Role changes are announced only when this is on.
        config(['permission.events_enabled' => true]);
    }

    protected function bootModule(): void
    {
        $kernel = $this->app->make(Kernel::class);

        if (method_exists($kernel, 'pushMiddleware')) {
            $kernel->pushMiddleware(RecordThreats::class);
        }

        if ($this->app->runningInConsole()) {
            $this->commands([PruneActivityLog::class]);
        }

        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            $schedule->command('activity-log:prune')->dailyAt('19:10');
        });

        $this->listenToAccounts();
        $this->listenToChanges();
    }

    private function listenToAccounts(): void
    {
        $recorder = fn (): Recorder => $this->app->make(Recorder::class);
        $user = fn (mixed $user): ?User => $user instanceof User ? $user : null;
        $via = fn (string $guard): string => $guard === 'mobile' ? 'Aplikasi HP' : 'Website';

        Event::listen(fn (Login $event) => $recorder()->account('auth.login', $user($event->user), ['via' => $via($event->guard)]));
        Event::listen(function (Logout $event) use ($recorder, $user, $via): void {
            if ($event->user !== null) {
                $recorder()->account('auth.logout', $user($event->user), ['via' => $via($event->guard)]);
            }
        });
        Event::listen(fn (PasswordReset $event) => $recorder()->account('auth.password_reset', $user($event->user)));
        Event::listen(fn (TwoFactorAuthenticationFailed $event) => $recorder()->security('security.login_failed', $user($event->user), ['reason' => 'Kode autentikasi salah']));
        Event::listen(function (Failed $event) use ($recorder, $user, $via): void {
            $email = $event->credentials['email'] ?? null;

            // Fortify does not say whose account it was.
            $account = $user($event->user) ?? (is_string($email) ? User::query()->where('email', $email)->first() : null);

            $recorder()->security('security.login_failed', $account, [
                'via' => $via($event->guard),
                // People sometimes type their password here: keep only emails.
                'email' => is_string($email) && filter_var($email, FILTER_VALIDATE_EMAIL) ? mb_substr($email, 0, 150) : null,
                'reason' => $event->credentials['reason'] ?? null,
            ]);
        });
    }

    private function listenToChanges(): void
    {
        foreach (['created', 'updated', 'deleted'] as $change) {
            Event::listen("eloquent.{$change}: *", function (string $name, array $payload) use ($change): void {
                if (($payload[0] ?? null) instanceof Model) {
                    $this->app->make(Recorder::class)->change($change, $payload[0]);
                }
            });
        }

        $role = function (RoleAttachedEvent|RoleDetachedEvent $event, string $action): void {
            $actor = auth()->user();

            if (! $actor instanceof User) {
                return;
            }

            $roles = collect($event->rolesOrIds instanceof Role ? [$event->rolesOrIds] : $event->rolesOrIds);
            $names = $roles->map(fn (mixed $item) => $item instanceof RoleModel ? $item->name : RoleModel::query()->whereKey($item)->value('name'))->filter()->values();

            if ($names->isNotEmpty()) {
                $this->app->make(Recorder::class)->account($action, $actor, [
                    'label' => $event->model->getAttribute('name'),
                    'roles' => $names->all(),
                ]);

                if ($action === 'access.role_added') {
                    $this->app->make(Alarm::class)->access($actor, $event->model->getAttribute('name'), $names->all());
                }
            }
        };
        Event::listen(fn (RoleAttachedEvent $event) => $role($event, 'access.role_added'));
        Event::listen(fn (RoleDetachedEvent $event) => $role($event, 'access.role_removed'));
    }
}
