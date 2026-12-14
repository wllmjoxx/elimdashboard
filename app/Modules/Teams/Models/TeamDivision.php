<?php

namespace App\Modules\Teams\Models;

use App\Models\User;
use App\Modules\Core\Models\Concerns\BelongsToChurch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Bidang: teams grouped under one Kepala Bidang.
 *
 * @property int $id
 * @property int|null $church_id
 * @property string $name
 * @property int|null $head_user_id
 */
class TeamDivision extends Model
{
    use BelongsToChurch;

    protected $fillable = ['name', 'head_user_id'];

    /**
     * @return BelongsTo<User, $this>
     */
    public function head(): BelongsTo
    {
        return $this->belongsTo(User::class, 'head_user_id');
    }

    /**
     * @return HasMany<Team, $this>
     */
    public function teams(): HasMany
    {
        return $this->hasMany(Team::class, 'division_id');
    }
}
