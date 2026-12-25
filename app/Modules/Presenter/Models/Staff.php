<?php

namespace App\Modules\Presenter\Models;

use App\Models\User;
use App\Modules\Presenter\Enums\StaffLevel;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $user_id
 * @property string $email where approval codes go
 * @property StaffLevel $level
 * @property-read User $user
 */
class Staff extends Model
{
    protected $table = 'presenter_staff';

    protected $guarded = [];

    protected function casts(): array
    {
        return ['level' => StaffLevel::class];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
