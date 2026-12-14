<?php

namespace App\Modules\Teams\Models;

use App\Models\User;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamRoleStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * A custom role inside one team, e.g. "Koordinator Jadwal". It gives its
 * holders the listed abilities once a Koordinator has approved it.
 *
 * @property int $id
 * @property int $team_id
 * @property string $name
 * @property string|null $description
 * @property list<string> $abilities
 * @property TeamRoleStatus $status
 * @property int|null $created_by
 * @property int|null $reviewed_by
 * @property Carbon|null $reviewed_at
 * @property string|null $review_note
 */
class TeamRole extends Model
{
    protected $fillable = ['name', 'description', 'abilities'];

    protected $attributes = [
        'status' => 'pending',
    ];

    protected function casts(): array
    {
        return [
            'abilities' => 'array',
            'status' => TeamRoleStatus::class,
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
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    /**
     * @return HasMany<TeamMember, $this>
     */
    public function holders(): HasMany
    {
        return $this->hasMany(TeamMember::class);
    }

    /**
     * @return list<TeamAbility>
     */
    public function abilityList(): array
    {
        return TeamAbility::fromList($this->abilities ?? []);
    }

    public function isApproved(): bool
    {
        return $this->status === TeamRoleStatus::Approved;
    }
}
