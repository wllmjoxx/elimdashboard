<?php

namespace App\Modules\Presenter\Models;

use App\Models\User;
use App\Modules\Core\Models\Church;
use App\Modules\Presenter\Enums\RequestStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Permission for a branch (Core's Church) to receive a free license. Adding a
 * branch in Cabang & Akses is not enough: a second person approves it here.
 *
 * @property int $id
 * @property int $church_id
 * @property string|null $approved_name
 * @property RequestStatus $status
 * @property int|null $requested_by
 * @property CarbonImmutable $created_at
 * @property-read Church $church
 * @property-read User|null $requester
 */
class Branch extends Model
{
    protected $table = 'presenter_branches';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status' => RequestStatus::class,
            'decided_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Church, $this>
     */
    public function church(): BelongsTo
    {
        return $this->belongsTo(Church::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function isEligible(): bool
    {
        return $this->status === RequestStatus::Approved && $this->approved_name === $this->church->name;
    }
}
