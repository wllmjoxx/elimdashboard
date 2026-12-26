<?php

namespace App\Modules\Attendance\Models;

use App\Models\User;
use App\Modules\Schedules\Models\Assignment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * "Lupa absen": was at the service but did not check in. Counts only once a
 * leader agrees.
 *
 * @property int $id
 * @property int $assignment_id
 * @property int $user_id
 * @property Carbon $arrived_at
 * @property string $reason
 * @property string $status
 * @property string|null $review_note
 */
class ManualRequest extends Model
{
    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    protected $table = 'attendance_requests';

    protected $guarded = ['id'];

    protected $attributes = ['status' => self::PENDING];

    protected function casts(): array
    {
        return ['arrived_at' => 'datetime', 'reviewed_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<Assignment, $this>
     */
    public function assignment(): BelongsTo
    {
        return $this->belongsTo(Assignment::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
