<?php

namespace App\Modules\Presenter\Support;

use App\Modules\Presenter\Enums\Billing;
use App\Modules\Presenter\Enums\InvoiceStatus;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Invoice;
use App\Modules\Presenter\Models\Plan;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Bills and what happens once they are paid. There is no payment provider
 * yet; its webhook will call settle(). On purpose there is no button for it:
 * marking a bill paid by hand would be a free license.
 */
class Invoices
{
    private const DUE_DAYS = 7;

    /**
     * The open bill for this choice; an earlier open bill for something else
     * is closed. Null while the package has no price.
     */
    public function open(Customer $customer, PlanKey $key, Billing $billing): ?Invoice
    {
        $amount = Plan::for($key)->amount($billing);

        if ($amount === null) {
            return null;
        }

        return DB::transaction(function () use ($customer, $key, $billing, $amount) {
            Customer::query()->whereKey($customer->id)->lockForUpdate()->first();

            $open = Invoice::query()
                ->where('customer_id', $customer->id)
                ->where('status', InvoiceStatus::Pending->value)
                ->get();

            foreach ($open as $invoice) {
                if ($invoice->plan_key === $key && $invoice->billing === $billing && $invoice->due_at->isFuture()) {
                    return $invoice;
                }

                $invoice->forceFill(['status' => InvoiceStatus::Expired])->save();
            }

            return Invoice::query()->create([
                'customer_id' => $customer->id,
                'number' => 'EP-'.now()->format('ymd').'-'.Str::upper(Str::random(8)),
                'plan_key' => $key,
                'billing' => $billing,
                'amount' => $amount,
                'months' => $billing === Billing::Yearly ? 12 : 1,
                'status' => InvoiceStatus::Pending,
                'due_at' => now()->addDays(self::DUE_DAYS),
            ]);
        });
    }

    /**
     * Payment confirmed by the provider. Safe to call twice.
     */
    public function settle(Invoice $invoice, string $method, string $reference): void
    {
        DB::transaction(function () use ($invoice, $method, $reference) {
            $customer = Customer::query()->whereKey($invoice->customer_id)->lockForUpdate()->firstOrFail();
            $invoice = Invoice::query()->whereKey($invoice->id)->lockForUpdate()->firstOrFail();

            if ($invoice->status === InvoiceStatus::Paid) {
                return;
            }

            $invoice->forceFill([
                'status' => InvoiceStatus::Paid,
                'method' => $method,
                'gateway_ref' => $reference,
                'paid_at' => now(),
            ])->save();

            $customer->forceFill([
                'plan_key' => $invoice->plan_key,
                'paid_until' => $this->startsAt($customer)->addMonthsNoOverflow($invoice->months),
                'license_key' => $customer->license_key ?? $this->newKey(),
            ])->save();

            app(History::class)->record('presenter.invoice.paid', $invoice, "{$customer->name}, {$invoice->number}");
        });
    }

    /**
     * A new period follows the time that is still left.
     */
    public function startsAt(Customer $customer): CarbonImmutable
    {
        return collect([now(), $customer->trial_ends_at, $customer->paid_until])->filter()->max()->copy();
    }

    private function newKey(): string
    {
        // Without 0/O and 1/I, which are easily misread.
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $block = fn () => implode('', array_map(fn () => $alphabet[random_int(0, 31)], range(1, 4)));

        return implode('-', ['EP', $block(), $block(), $block(), $block()]);
    }
}
