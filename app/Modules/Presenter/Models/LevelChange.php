<?php

namespace App\Modules\Presenter\Models;

use App\Models\User;
use App\Modules\Presenter\Enums\RequestStatus;
use App\Modules\Presenter\Enums\StaffLevel;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A new level (or none) for someone, waiting for another approver.
 *
 * @property int $id
 * @property int $user_id
 * @property StaffLevel|null $level
 * @property RequestStatus $status
 * @property int|null $requested_by
 * @property CarbonImmutable $created_at
 * @property-read User $user
 * @property-read User|null $requester
 */
class LevelChange extends Model
{
    protected $table = 'presenter_level_changes';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'level' => StaffLevel::class,
            'status' => RequestStatus::class,
            'decided_at' => 'datetime',
        ];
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
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }
}
