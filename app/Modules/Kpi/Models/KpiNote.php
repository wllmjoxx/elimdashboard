<?php

namespace App\Modules\Kpi\Models;

use App\Models\User;
use App\Modules\Kpi\Enums\KpiNoteType;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $team_id
 * @property int $user_id
 * @property KpiNoteType $type
 * @property CarbonInterface $occurred_on
 * @property string $note
 * @property int|null $created_by
 */
class KpiNote extends Model
{
    protected $fillable = ['user_id', 'type', 'occurred_on', 'note'];

    protected function casts(): array
    {
        return ['type' => KpiNoteType::class, 'occurred_on' => 'date'];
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
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
