<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\Billing;
use App\Modules\Presenter\Enums\ChurchStatus;
use App\Modules\Presenter\Enums\InvoiceStatus;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Plan;
use App\Modules\Presenter\Support\Invoices;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Where a customer picks a package when the trial ends. Anyone holding the
 * link can open it, so it shows as little about the customer as possible.
 */
class PublicTiersController extends Controller
{
    public function index(Request $request, Invoices $invoices, string $code): Response
    {
        $customer = Customer::query()->where('code', $code)->first();
        $invoice = $customer?->invoices()->where('status', InvoiceStatus::Pending->value)->where('due_at', '>', now())->latest('id')->first();

        $response = Inertia::render('presenter/public/tiers', [
            'customer' => $customer === null ? null : [
                'code' => $customer->code,
                'name' => $customer->name,
                'maskedEmail' => $customer->maskedEmail(),
                'state' => $customer->state()->value,
                'endsAt' => ($customer->paid_until ?? $customer->trial_ends_at)->toIso8601String(),
                'status' => $customer->church_status->value,
                'note' => $customer->church_status === ChurchStatus::Rejected ? $customer->church_note : null,
            ],
            'tiers' => $customer === null ? [] : array_map(function (PlanKey $key) {
                $plan = Plan::for($key);

                return [
                    'key' => $key->value,
                    'churchOnly' => $key === PlanKey::Church,
                    'name' => $key->label(),
                    'price' => $plan->monthly_price,
                    'freeMonths' => $plan->free_months,
                    'summary' => $plan->summary,
                    'features' => $plan->features(),
                ];
            }, PlanKey::cases()),
            'startsAt' => $customer === null ? null : $invoices->startsAt($customer)->toDateString(),
            'invoice' => $invoice === null ? null : PaymentsController::present($invoice),
        ])->withViewData('seo', ['title' => 'Pilih paket Elim Presenter'])->toResponse($request);

        $response->headers->set('X-Robots-Tag', 'noindex, nofollow');
        $response->headers->set('Referrer-Policy', 'no-referrer');

        return $response->setStatusCode($customer === null ? 404 : 200);
    }

    /**
     * Church details, first time or again after a rejection.
     */
    public function church(Request $request, string $code): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'church_address' => ['required', 'string', 'max:255'],
            'church_link' => ['required', 'url:http,https', 'max:255'],
            'whatsapp' => ['required', 'string', 'max:30', 'regex:/^\+?[0-9 ()-]{8,30}$/'],
        ], [], ['name' => 'nama gereja', 'church_address' => 'alamat gereja', 'church_link' => 'link', 'whatsapp' => 'WhatsApp']);

        DB::transaction(function () use ($code, $data) {
            $customer = Customer::query()->where('code', $code)->lockForUpdate()->firstOrFail();
            abort_unless(in_array($customer->church_status, [ChurchStatus::None, ChurchStatus::Rejected], true), 409);

            $customer->forceFill([...$data, 'church_status' => ChurchStatus::Pending, 'church_note' => null])->save();
        });

        return back();
    }

    public function invoice(Request $request, Invoices $invoices, string $code): RedirectResponse
    {
        $customer = Customer::query()->where('code', $code)->firstOrFail();

        $data = $request->validate([
            'plan' => ['required', Rule::enum(PlanKey::class)],
            'billing' => ['required', Rule::enum(Billing::class)],
        ]);
        $plan = PlanKey::from($data['plan']);

        if ($plan === PlanKey::Church && $customer->church_status !== ChurchStatus::Verified) {
            throw ValidationException::withMessages(['plan' => 'Harga Gereja berlaku setelah datanya diverifikasi.']);
        }

        if ($invoices->open($customer, $plan, Billing::from($data['billing'])) === null) {
            throw ValidationException::withMessages(['plan' => 'Harga paket ini belum tersedia.']);
        }

        return back();
    }
}
