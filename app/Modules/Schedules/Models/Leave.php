<?php

namespace App\Modules\Schedules\Models;

use App\Models\User;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Izin: a servant is unavailable from starts_on to ends_on.
 *
 * @property int $id
 * @property int $team_id
 * @property int $user_id
 * @property CarbonInterface $starts_on
 * @property CarbonInterface $ends_on
 * @property string $reason
 * @property LeaveStatus $status
 * @property bool $is_late
 * @property bool $is_sudden
 * @property int|null $reviewed_by
 * @property CarbonInterface|null $reviewed_at
 * @property string|null $review_note
 * @property CarbonInterface|null $created_at
 */
class Leave extends Model
{
    protected $table = 'schedule_leaves';

    protected $fillable = ['starts_on', 'ends_on', 'reason'];

    protected $attributes = ['status' => 'pending', 'is_late' => false, 'is_sudden' => false];

    protected function casts(): array
    {
        return [
            'starts_on' => 'date',
            'ends_on' => 'date',
            'status' => LeaveStatus::class,
            'is_late' => 'boolean',
            'is_sudden' => 'boolean',
            'reviewed_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
