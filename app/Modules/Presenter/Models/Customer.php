<?php

namespace App\Modules\Presenter\Models;

use App\Modules\Presenter\Enums\ChurchStatus;
use App\Modules\Presenter\Enums\CustomerState;
use App\Modules\Presenter\Enums\PlanKey;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

/**
 * Someone using Elim Presenter outside our own branches: one account on one PC.
 *
 * @property int $id
 * @property string $code
 * @property PlanKey $type
 * @property string $name
 * @property string $city
 * @property string $contact_name
 * @property string $email
 * @property string $whatsapp
 * @property string $hardware_id
 * @property string|null $pc_name
 * @property string|null $app_version
 * @property string|null $church_address
 * @property string|null $church_link
 * @property ChurchStatus $church_status
 * @property string|null $church_note
 * @property int|null $church_checked_by
 * @property CarbonImmutable|null $church_checked_at
 * @property CarbonImmutable $trial_ends_at
 * @property PlanKey|null $plan_key
 * @property CarbonImmutable|null $paid_until
 * @property string|null $license_key
 * @property CarbonImmutable|null $last_seen_at
 * @property CarbonImmutable $created_at
 */
class Customer extends Model
{
    protected $table = 'presenter_customers';

    protected $guarded = [];

    protected $hidden = ['license_key'];

    protected $attributes = ['church_status' => 'none'];

    protected function casts(): array
    {
        return [
            'type' => PlanKey::class,
            'plan_key' => PlanKey::class,
            'church_status' => ChurchStatus::class,
            'church_checked_at' => 'datetime',
            'trial_ends_at' => 'datetime',
            'paid_until' => 'datetime',
            'last_seen_at' => 'datetime',
            'license_key' => 'encrypted',
        ];
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function state(): CustomerState
    {
        return match (true) {
            $this->paidAccessEndsAt()?->isFuture() ?? false => CustomerState::Active,
            $this->trial_ends_at->isFuture(), $this->heldOpen() => CustomerState::Trial,
            default => CustomerState::Locked,
        };
    }

    /**
     * End of the paid period plus the days a late payment is tolerated.
     */
    public function paidAccessEndsAt(): ?CarbonImmutable
    {
        return $this->paid_until?->copy()->addDays(Setting::number('late_days'));
    }

    /**
     * When access ends as things stand; null while it is held open for the
     * church check, which has no end date.
     */
    public function accessEndsAt(): ?CarbonImmutable
    {
        return match (true) {
            $this->paid_until !== null => $this->paidAccessEndsAt(),
            $this->trial_ends_at->isPast() && $this->heldOpen() => null,
            default => $this->trial_ends_at,
        };
    }

    /**
     * The package whose features apply: the one paid for, else the one that
     * fits what they registered as.
     */
    public function planKey(): PlanKey
    {
        return $this->plan_key ?? $this->type;
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function inState(Builder $query, CustomerState $state): void
    {
        $paidFrom = now()->subDays(Setting::number('late_days'));
        $paid = fn (Builder $q) => $q->where('paid_until', '>', $paidFrom);
        $trial = function (Builder $q) {
            $q->where('trial_ends_at', '>', now());

            if (Setting::number('open_while_checking') === 1) {
                $q->orWhere(fn (Builder $held) => $held->whereNull('paid_until')->where('church_status', ChurchStatus::Pending->value));
            }
        };
        $notPaid = fn (Builder $q) => $q->whereNull('paid_until')->orWhere('paid_until', '<=', $paidFrom);

        match ($state) {
            CustomerState::Active => $query->where($paid),
            CustomerState::Trial => $query->where($notPaid)->where($trial),
            CustomerState::Locked => $query->where($notPaid)->whereNot($trial),
        };
    }

    public static function newCode(): string
    {
        do {
            $code = Str::password(18, letters: true, numbers: true, symbols: false);
        } while (static::query()->where('code', $code)->exists());

        return $code;
    }

    /**
     * "budi@gereja.id" as "b•••@gereja.id".
     */
    public function maskedEmail(): string
    {
        [$name, $domain] = explode('@', $this->email, 2);

        return Str::substr($name, 0, 1).'•••@'.$domain;
    }

    private function heldOpen(): bool
    {
        return $this->paid_until === null
            && $this->church_status === ChurchStatus::Pending
            && Setting::number('open_while_checking') === 1;
    }
}
