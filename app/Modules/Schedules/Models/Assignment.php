<?php

namespace App\Modules\Schedules\Models;

use App\Models\User;
use App\Modules\Schedules\Enums\AssignmentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One person on duty at one position of a service.
 *
 * @property int $id
 * @property int $event_id
 * @property int $position_id
 * @property int $user_id
 * @property AssignmentStatus $status
 * @property int|null $swapped_from_id
 */
class Assignment extends Model
{
    protected $table = 'schedule_assignments';

    protected $fillable = ['position_id', 'user_id', 'status', 'swapped_from_id'];

    protected $attributes = ['status' => 'assigned'];

    protected function casts(): array
    {
        return ['status' => AssignmentStatus::class];
    }

    /**
     * @return BelongsTo<ScheduleEvent, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(ScheduleEvent::class, 'event_id');
    }

    /**
     * @return BelongsTo<Position, $this>
     */
    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
