<?php

namespace App\Modules\Presenter\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Numbers the approvers may change in Elim Presenter › Pengaturan.
 *
 * @property string $key
 * @property int $value
 */
class Setting extends Model
{
    public const DEFAULTS = [
        'trial_days' => 30,
        'offline_days' => 7,
        'late_days' => 3,
        // 1: an ended trial stays open while the church details are checked.
        'open_while_checking' => 0,
    ];

    protected $table = 'presenter_settings';

    protected $primaryKey = 'key';

    protected $keyType = 'string';

    public $incrementing = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['value' => 'integer'];
    }

    public static function number(string $key): int
    {
        return self::values()[$key];
    }

    /**
     * Read once per request or job.
     *
     * @return array<string, int>
     */
    public static function values(): array
    {
        return app('presenter.settings');
    }

    /**
     * @return array<string, int>
     */
    public static function stored(): array
    {
        return [...self::DEFAULTS, ...array_map(intval(...), static::query()->pluck('value', 'key')->all())];
    }

    /**
     * @param  array<string, int>  $values
     */
    public static function store(array $values): void
    {
        foreach (array_intersect_key($values, self::DEFAULTS) as $key => $value) {
            static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
        }

        app()->forgetInstance('presenter.settings');
    }
}
