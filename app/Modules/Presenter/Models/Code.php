<?php

namespace App\Modules\Presenter\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

/**
 * A six-digit code sent by email, tied to one purpose (see Support\Codes).
 *
 * @property int $id
 * @property string $purpose
 * @property string $email
 * @property string $code_hash
 * @property array<string, mixed>|null $payload
 * @property int $attempts
 * @property CarbonImmutable $expires_at
 */
class Code extends Model
{
    use MassPrunable;

    public const UPDATED_AT = null;

    protected $table = 'presenter_codes';

    protected $guarded = [];

    protected $hidden = ['code_hash', 'payload'];

    protected function casts(): array
    {
        return [
            'payload' => 'encrypted:array',
            'attempts' => 'integer',
            'expires_at' => 'datetime',
        ];
    }

    /**
     * @return Builder<self>
     */
    public function prunable(): Builder
    {
        return static::query()->where('expires_at', '<', now()->subDay());
    }

    public function isUsable(): bool
    {
        return $this->expires_at->isFuture() && $this->attempts < (int) config('modules.presenter.code.max_attempts');
    }
}
