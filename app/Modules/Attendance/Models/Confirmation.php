<?php

namespace App\Modules\Attendance\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $assignment_id
 * @property Carbon $confirmed_at
 * @property string $via
 */
class Confirmation extends Model
{
    protected $table = 'attendance_confirmations';

    public $timestamps = false;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['confirmed_at' => 'datetime'];
    }
}
