<?php

namespace App\Modules\Guard\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * An address the site treats differently: `verify` (visitors solve a puzzle
 * first), `blocked` (nothing opens) or `safe` (never marked).
 *
 * @property int $id
 * @property string $ip
 * @property string $state
 * @property string $scope
 * @property string|null $label
 * @property int $hits
 * @property int $strikes
 * @property Carbon|null $until
 * @property int|null $user_id
 * @property-read User|null $user
 */
#[Fillable(['ip', 'state', 'scope', 'label', 'hits', 'strikes', 'until', 'user_id'])]
class GuardedIp extends Model
{
    protected $table = 'guard_ips';

    protected function casts(): array
    {
        return ['until' => 'datetime', 'hits' => 'integer', 'strikes' => 'integer'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @param  Builder<self>  $query
     */
    public function scopeActive(Builder $query): void
    {
        $query->where(fn (Builder $query) => $query->whereNull('until')->orWhere('until', '>', now()));
    }

    public function isActive(): bool
    {
        return $this->until === null || $this->until->isFuture();
    }
}
