<?php

namespace App\Modules\Attendance\Models;

use App\Models\User;
use App\Modules\Schedules\Models\Assignment;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $assignment_id
 * @property int $user_id
 * @property Carbon $checked_in_at
 * @property string $method
 * @property int|null $distance_m
 * @property int|null $accuracy_m
 * @property int $late_minutes
 * @property int|null $corrected_by
 * @property string|null $correction_note
 */
class Checkin extends Model
{
    protected $table = 'attendance_checkins';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['checked_in_at' => 'datetime', 'late_minutes' => 'integer'];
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
    public function corrector(): BelongsTo
    {
        return $this->belongsTo(User::class, 'corrected_by');
    }
}
