<?php

namespace App\Modules\Presenter\Models;

use App\Modules\Presenter\Enums\Billing;
use App\Modules\Presenter\Enums\InvoiceStatus;
use App\Modules\Presenter\Enums\PlanKey;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One bill. The amount is copied from the package when the bill is made, so
 * later price changes never touch it.
 *
 * @property int $id
 * @property int $customer_id
 * @property string $number
 * @property PlanKey $plan_key
 * @property Billing $billing
 * @property int $amount
 * @property int $months
 * @property InvoiceStatus $status
 * @property string|null $method
 * @property string|null $gateway_ref
 * @property CarbonImmutable $due_at
 * @property CarbonImmutable|null $paid_at
 * @property CarbonImmutable $created_at
 * @property-read Customer $customer
 */
class Invoice extends Model
{
    protected $table = 'presenter_invoices';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'plan_key' => PlanKey::class,
            'billing' => Billing::class,
            'status' => InvoiceStatus::class,
            'amount' => 'integer',
            'months' => 'integer',
            'due_at' => 'datetime',
            'paid_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Customer, $this>
     */
    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }
}
