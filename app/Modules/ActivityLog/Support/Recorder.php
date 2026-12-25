<?php

namespace App\Modules\ActivityLog\Support;

use App\Models\User;
use App\Modules\Core\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

/**
 * Adds sign-ins, data changes and attack attempts to the audit log. A log
 * entry that cannot be written never breaks the request itself.
 */
class Recorder
{
    public function __construct(private readonly Alarm $alarm) {}

    /**
     * @param  array<string, mixed>  $metadata
     */
    public function account(string $action, ?User $user, array $metadata = []): void
    {
        $this->write($action, $user, $metadata);
    }

    /**
     * An attack attempt or refused request. Limited per address and in total.
     *
     * @param  array<string, mixed>  $metadata
     */
    public function security(string $action, ?User $user = null, array $metadata = []): void
    {
        // Counted before the limit: the list stays short, the warning complete.
        $this->alarm->hear($action, $metadata);

        rescue(function () use ($action, $user, $metadata): void {
            $own = 'activity-log:'.$action.':'.request()->ip();

            if (RateLimiter::tooManyAttempts($own, (int) config('modules.activity-log.security_per_minute'))
                || RateLimiter::tooManyAttempts('activity-log:total', (int) config('modules.activity-log.security_total_per_minute'))) {
                return;
            }

            RateLimiter::hit($own);
            RateLimiter::hit('activity-log:total');
            $this->write($action, $user, $metadata);
        });
    }

    /**
     * A record added, changed or removed by the signed-in user. Only the
     * names of changed fields are kept, never their contents.
     */
    public function change(string $event, Model $model): void
    {
        $user = auth()->user();

        if (! $user instanceof User || in_array($model::class, config('modules.activity-log.ignored_models'), true)
            || Str::startsWith($model::class, config('modules.activity-log.ignored_namespaces'))) {
            return;
        }

        $fields = $event === 'updated'
            ? array_values(array_diff(array_keys($model->getChanges()), config('modules.activity-log.ignored_fields')))
            : [];

        if ($event === 'updated' && $fields === []) {
            return;
        }

        $this->write('data.'.$event, $user, array_filter([
            'model' => class_basename($model),
            'label' => $this->label($model),
            'fields' => $fields,
        ]), $model);
    }

    /** Name or title of a record, so it is still readable once it is gone. */
    public function label(Model $model): ?string
    {
        foreach (['title', 'name', 'key'] as $field) {
            $value = $model->getAttributes()[$field] ?? null;

            if (is_string($value) && $value !== '') {
                return mb_substr($value, 0, 100);
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    private function write(string $action, ?User $user, array $metadata, ?Model $subject = null): void
    {
        rescue(fn () => AuditLog::query()->create([
            'church_id' => $subject?->getAttributes()['church_id'] ?? $user?->church_id,
            'user_id' => $user?->id,
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => is_int($subject?->getKey()) ? $subject->getKey() : null,
            'metadata' => array_filter([...$metadata, 'agent' => mb_substr((string) request()->userAgent(), 0, 300)]),
            'ip' => request()->ip(),
        ]));
    }
}
