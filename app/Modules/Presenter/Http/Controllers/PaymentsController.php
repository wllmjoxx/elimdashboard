<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\InvoiceStatus;
use App\Modules\Presenter\Models\Invoice;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Bills, read only: a bill becomes paid through the payment provider, never
 * by hand (see Support\Invoices).
 */
class PaymentsController extends Controller
{
    public function index(Request $request): Response
    {
        $status = InvoiceStatus::tryFrom((string) $request->query('status'));

        $invoices = Invoice::query()
            ->with('customer:id,name')
            ->when($status, fn ($query) => match ($status) {
                InvoiceStatus::Paid => $query->where('status', $status->value),
                InvoiceStatus::Pending => $query->where('status', $status->value)->where('due_at', '>', now()),
                InvoiceStatus::Expired => $query->where(fn ($q) => $q->where('status', $status->value)
                    ->orWhere(fn ($late) => $late->where('status', InvoiceStatus::Pending->value)->where('due_at', '<=', now()))),
            })
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Invoice $invoice) => [
                ...self::present($invoice),
                'customer' => ['id' => $invoice->customer_id, 'name' => $invoice->customer->name],
            ]);

        return Inertia::render('presenter/payments', ['invoices' => $invoices, 'status' => $status?->value]);
    }

    /**
     * @return array<string, mixed>
     */
    public static function present(Invoice $invoice): array
    {
        $status = $invoice->status === InvoiceStatus::Pending && $invoice->due_at->isPast()
            ? InvoiceStatus::Expired
            : $invoice->status;

        return [
            'id' => $invoice->id,
            'number' => $invoice->number,
            'plan' => $invoice->plan_key->label(),
            'billing' => $invoice->billing->label(),
            'amount' => $invoice->amount,
            'status' => $status->value,
            'statusLabel' => $status->label(),
            'method' => $invoice->method,
            'dueAt' => $invoice->due_at->toIso8601String(),
            'paidAt' => $invoice->paid_at?->toIso8601String(),
        ];
    }
}
