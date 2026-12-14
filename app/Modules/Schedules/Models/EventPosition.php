<?php

namespace App\Modules\Schedules\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * How many people a position needs at one service.
 *
 * @property int $id
 * @property int $event_id
 * @property int $position_id
 * @property int $needed
 */
class EventPosition extends Model
{
    protected $table = 'schedule_event_positions';

    public $timestamps = false;

    protected $fillable = ['position_id', 'needed'];

    /**
     * @return BelongsTo<Position, $this>
     */
    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    /**
     * @return BelongsTo<ScheduleEvent, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(ScheduleEvent::class, 'event_id');
    }
}
