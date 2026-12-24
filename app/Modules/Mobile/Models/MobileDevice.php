<?php

namespace App\Modules\Mobile\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A phone that receives push notifications.
 *
 * @property int $id
 * @property int|null $church_id
 * @property int|null $user_id
 * @property string $push_token
 * @property string $platform
 * @property string|null $app_version
 * @property bool $notify_devotionals
 * @property bool $notify_announcements
 * @property bool $notify_events
 * @property bool $notify_prayer
 * @property bool $notify_live
 * @property bool $notify_service
 * @property Carbon|null $last_seen_at
 */
class MobileDevice extends Model
{
    public const TOPICS = ['devotionals', 'announcements', 'events', 'prayer', 'live', 'service'];

    protected $guarded = [];

    protected $attributes = [
        'notify_devotionals' => true,
        'notify_announcements' => true,
        'notify_events' => true,
        'notify_prayer' => true,
        'notify_live' => true,
        'notify_service' => true,
    ];

    protected function casts(): array
    {
        return [
            'notify_devotionals' => 'boolean',
            'notify_announcements' => 'boolean',
            'notify_events' => 'boolean',
            'notify_prayer' => 'boolean',
            'notify_live' => 'boolean',
            'notify_service' => 'boolean',
            'last_seen_at' => 'datetime',
        ];
    }

    /**
     * @return array<string, bool>
     */
    public function topics(): array
    {
        return collect(self::TOPICS)->mapWithKeys(fn (string $topic) => [$topic => (bool) $this->getAttribute("notify_{$topic}")])->all();
    }
}
