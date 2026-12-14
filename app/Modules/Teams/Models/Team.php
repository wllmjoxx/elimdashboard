<?php

namespace App\Modules\Teams\Models;

use App\Modules\Core\Models\Concerns\BelongsToChurch;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamMemberStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * A tim pelayan (later also komisi).
 *
 * @property int $id
 * @property int|null $church_id
 * @property int|null $division_id
 * @property string $name
 * @property string $slug
 * @property string|null $description
 * @property string $kind
 * @property array<string, mixed>|null $settings
 * @property bool $is_active
 */
class Team extends Model
{
    use BelongsToChurch;

    protected $fillable = ['division_id', 'name', 'description', 'kind', 'settings', 'is_active'];

    protected $attributes = [
        'kind' => 'service',
        'is_active' => true,
    ];

    protected function casts(): array
    {
        return [
            'settings' => 'array',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Team $team) {
            if (blank($team->slug)) {
                $base = Str::slug($team->name) ?: 'tim';
                $slug = $base;
                $i = 2;

                while (static::query()->withoutGlobalScopes()->where('church_id', $team->church_id)->where('slug', $slug)->exists()) {
                    $slug = $base.'-'.$i++;
                }

                $team->slug = $slug;
            }
        });
    }

    /**
     * @return BelongsTo<TeamDivision, $this>
     */
    public function division(): BelongsTo
    {
        return $this->belongsTo(TeamDivision::class, 'division_id');
    }

    /**
     * @return HasMany<TeamMember, $this>
     */
    public function members(): HasMany
    {
        return $this->hasMany(TeamMember::class);
    }

    /**
     * Members still in the team (active or waiting for their account).
     *
     * @return HasMany<TeamMember, $this>
     */
    public function currentMembers(): HasMany
    {
        return $this->members()->where('status', '!=', TeamMemberStatus::Left->value);
    }

    /**
     * @return HasMany<TeamRole, $this>
     */
    public function roles(): HasMany
    {
        return $this->hasMany(TeamRole::class);
    }

    public function setting(string $key, mixed $default = null): mixed
    {
        return data_get($this->settings ?? [], $key, $default ?? config("modules.teams.defaults.{$key}"));
    }

    /**
     * What Pengurus may do in this team, set by the Ketua.
     *
     * @return list<TeamAbility>
     */
    public function officerAbilities(): array
    {
        return TeamAbility::fromList((array) $this->setting('officer_abilities'));
    }
}
