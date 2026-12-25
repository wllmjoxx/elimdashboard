<?php

namespace App\Modules\Presenter\Models;

use App\Models\User;
use App\Modules\Core\Models\Church;
use App\Modules\Presenter\Enums\RequestStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Free license for one PC of one of our own branches.
 *
 * @property int $id
 * @property int $church_id
 * @property string $hardware_id
 * @property string|null $pc_name
 * @property string $purpose
 * @property RequestStatus $status
 * @property int|null $requested_by
 * @property int|null $pic_id
 * @property CarbonImmutable|null $approved_at
 * @property CarbonImmutable|null $expires_at
 * @property CarbonImmutable|null $last_seen_at
 * @property CarbonImmutable $created_at
 * @property-read Church $church
 * @property-read User|null $requester
 * @property-read User|null $pic
 */
class BranchLicense extends Model
{
    protected $table = 'presenter_branch_licenses';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'status' => RequestStatus::class,
            'approved_at' => 'datetime',
            'expires_at' => 'datetime',
            'ended_at' => 'datetime',
            'last_seen_at' => 'datetime',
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

    /**
     * @return BelongsTo<User, $this>
     */
    public function pic(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pic_id');
    }

    /**
     * Waiting or approved, also when expired: it still holds the branch's
     * one place until it is renewed or revoked.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function open(Builder $query): void
    {
        $query->whereIn('status', [RequestStatus::Pending->value, RequestStatus::Approved->value]);
    }

    public function isActive(): bool
    {
        return $this->status === RequestStatus::Approved && ($this->expires_at?->isFuture() ?? false);
    }

    public function isRenewable(): bool
    {
        return $this->status === RequestStatus::Approved
            && $this->expires_at !== null
            && $this->expires_at->lte(now()->addDays((int) config('modules.presenter.renew_within_days')));
    }
}
