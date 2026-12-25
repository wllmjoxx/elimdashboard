<?php

namespace App\Modules\Schedules\Models;

use App\Models\User;
use App\Modules\Schedules\Enums\RosterStatus;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * One month of a team's schedule.
 *
 * @property int $id
 * @property int $team_id
 * @property CarbonInterface $month
 * @property RosterStatus $status
 * @property int|null $created_by
 * @property CarbonInterface|null $submitted_at
 * @property int|null $leader_approved_by
 * @property CarbonInterface|null $leader_approved_at
 * @property int|null $coordinator_approved_by
 * @property CarbonInterface|null $coordinator_approved_at
 * @property int|null $rejected_by
 * @property string|null $rejection_note
 * @property CarbonInterface|null $published_at
 * @property array<string, list<string>>|null $draft row code => emails or typed names
 * @property int|null $draft_by
 * @property CarbonInterface|null $draft_at
 */
class Roster extends Model
{
    protected $table = 'schedule_rosters';

    protected $fillable = ['month'];

    protected $attributes = ['status' => 'draft'];

    protected function casts(): array
    {
        return [
            'month' => 'date',
            'status' => RosterStatus::class,
            'submitted_at' => 'datetime',
            'leader_approved_at' => 'datetime',
            'coordinator_approved_at' => 'datetime',
            'published_at' => 'datetime',
            'draft' => 'array',
            'draft_at' => 'datetime',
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
     * @return HasMany<ScheduleEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(ScheduleEvent::class)->orderBy('starts_at');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function leaderApprover(): BelongsTo
    {
        return $this->belongsTo(User::class, 'leader_approved_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function coordinatorApprover(): BelongsTo
    {
        return $this->belongsTo(User::class, 'coordinator_approved_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function drafter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'draft_by');
    }

    public function label(): string
    {
        return $this->month->locale('id')->translatedFormat('F Y');
    }

    public function isPublished(): bool
    {
        return $this->status === RosterStatus::Published;
    }
}
