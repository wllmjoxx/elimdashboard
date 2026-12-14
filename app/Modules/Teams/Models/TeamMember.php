<?php

namespace App\Modules\Teams\Models;

use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Someone in a team. Added by email: until that email has an active account
 * the row is "invited" and has no user.
 *
 * @property int $id
 * @property int $team_id
 * @property int|null $user_id
 * @property string $email
 * @property TeamLevel $level
 * @property int|null $team_role_id
 * @property TeamMemberStatus $status
 * @property Carbon|null $joined_at
 * @property int|null $invited_by
 * @property Carbon|null $left_at
 * @property Carbon|null $created_at
 */
class TeamMember extends Model
{
    protected $fillable = ['email', 'level', 'team_role_id', 'status', 'joined_at', 'user_id', 'invited_by', 'left_at'];

    protected $attributes = [
        'level' => 'member',
        'status' => 'active',
    ];

    protected function casts(): array
    {
        return [
            'level' => TeamLevel::class,
            'status' => TeamMemberStatus::class,
            'joined_at' => 'date',
            'left_at' => 'datetime',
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
     * @return BelongsTo<Member, $this>
     */
    public function inviter(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'invited_by');
    }

    /**
     * @return BelongsTo<Member, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'user_id');
    }

    /**
     * @return BelongsTo<TeamRole, $this>
     */
    public function role(): BelongsTo
    {
        return $this->belongsTo(TeamRole::class, 'team_role_id');
    }

    public function isActive(): bool
    {
        return $this->status === TeamMemberStatus::Active;
    }

    /**
     * "2 tahun 3 bulan" since joining, or null when the date is unknown.
     */
    public function tenure(): ?string
    {
        if ($this->joined_at === null) {
            return null;
        }

        $diff = $this->joined_at->diff(now());
        $parts = array_filter([
            $diff->y > 0 ? "{$diff->y} tahun" : null,
            $diff->m > 0 ? "{$diff->m} bulan" : null,
        ]);

        return $parts === [] ? 'Kurang dari 1 bulan' : implode(' ', $parts);
    }
}
