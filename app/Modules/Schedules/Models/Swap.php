<?php

namespace App\Modules\Schedules\Models;

use App\Models\User;
use App\Modules\Schedules\Enums\SwapStatus;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $team_id
 * @property int $assignment_id
 * @property int $requester_id
 * @property int $target_user_id
 * @property int|null $target_assignment_id
 * @property SwapStatus $status
 * @property string|null $message
 * @property CarbonInterface|null $responded_at
 * @property CarbonInterface|null $created_at
 */
class Swap extends Model
{
    protected $table = 'schedule_swaps';

    protected $fillable = ['assignment_id', 'target_user_id', 'target_assignment_id', 'message'];

    protected $attributes = ['status' => 'pending'];

    protected function casts(): array
    {
        return ['status' => SwapStatus::class, 'responded_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Assignment, $this>
     */
    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }

    /**
     * @return BelongsTo<Assignment, $this>
     */
    public function targetAssignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class, 'target_assignment_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function target(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }
}
