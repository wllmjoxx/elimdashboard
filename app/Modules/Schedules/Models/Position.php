<?php

namespace App\Modules\Schedules\Models;

use App\Modules\Teams\Models\Team;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $team_id
 * @property string $name
 * @property int $default_slots
 * @property int $sort
 */
class Position extends Model
{
    protected $table = 'schedule_positions';

    protected $fillable = ['name', 'default_slots', 'sort'];

    protected $attributes = ['default_slots' => 1, 'sort' => 0];

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }
}
