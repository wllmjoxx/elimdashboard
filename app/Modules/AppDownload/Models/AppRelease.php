<?php

namespace App\Modules\AppDownload\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * The Android app file. Only the newest upload is kept; it lives on the
 * private disk and is sent by the download route.
 *
 * @property int $id
 * @property string $version
 * @property string|null $notes
 * @property bool $required
 * @property string $path
 * @property int $size
 * @property int $downloads
 * @property int|null $uploaded_by
 * @property Carbon|null $created_at
 */
class AppRelease extends Model
{
    protected $fillable = ['version', 'notes', 'required', 'path', 'size', 'uploaded_by'];

    protected function casts(): array
    {
        return [
            'required' => 'boolean',
        ];
    }

    public static function current(): ?self
    {
        return static::query()->latest('id')->first();
    }

    public function fileName(): string
    {
        return 'ggp-elim-'.$this->version.'.apk';
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }
}
