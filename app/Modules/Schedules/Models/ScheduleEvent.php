<?php

namespace App\Modules\Schedules\Models;

use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A service in a month's schedule.
 *
 * @property int $id
 * @property int $roster_id
 * @property int $team_id
 * @property string $name
 * @property string|null $kind raya, komisi
 * @property CarbonInterface $starts_at
 * @property CarbonInterface|null $rehearsal_at
 * @property CarbonInterface $arrive_by
 * @property string|null $notes
 * @property string|null $venue
 * @property string|null $rehearsal_notes
 * @property string|null $songs
 */
class ScheduleEvent extends Model
{
    public const RAYA = 'raya';

    public const KOMISI = 'komisi';

    protected $table = 'schedule_events';

    protected $fillable = ['name', 'kind', 'starts_at', 'rehearsal_at', 'arrive_by', 'notes', 'venue', 'rehearsal_notes', 'songs'];

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'rehearsal_at' => 'datetime',
            'arrive_by' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Roster, $this>
     */
    public function roster(): BelongsTo
    {
        return $this->belongsTo(Roster::class);
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    /**
     * @return HasMany<EventPosition, $this>
     */
    public function needs(): HasMany
    {
        return $this->hasMany(EventPosition::class, 'event_id');
    }

    /**
     * @return HasMany<Assignment, $this>
     */
    public function assignments(): HasMany
    {
        return $this->hasMany(Assignment::class, 'event_id');
    }

    public function label(): string
    {
        return $this->name.', '.$this->local('starts_at')->translatedFormat('l j F Y, H.i');
    }

    public function local(string $attribute): CarbonInterface
    {
        return $this->{$attribute}->copy()->setTimezone((string) config('modules.schedules.timezone'))->locale('id');
    }
}
