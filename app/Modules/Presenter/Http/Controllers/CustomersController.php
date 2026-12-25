<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\CustomerState;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Models\Invoice;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\History;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CustomersController extends Controller
{
    public function index(Request $request): Response
    {
        $state = CustomerState::tryFrom((string) $request->query('status'));
        $search = trim(mb_substr((string) $request->query('cari'), 0, 80));

        $customers = Customer::query()
            ->when($state, fn ($query) => $query->inState($state))
            ->when($search !== '', function ($query) use ($search) {
                $like = '%'.preg_replace('/[%_!]/', '!$0', $search).'%';

                $query->where(fn ($q) => $q->whereRaw("name like ? escape '!'", [$like])
                    ->orWhereRaw("contact_name like ? escape '!'", [$like]));
            })
            ->latest('id')
            ->paginate(25)
            ->withQueryString()
            ->through(fn (Customer $customer) => [
                ...$this->summary($customer),
                'contact' => $customer->contact_name,
                'whatsapp' => $customer->whatsapp,
            ]);

        return Inertia::render('presenter/index', [
            'customers' => $customers,
            'filters' => ['status' => $state?->value, 'cari' => $search],
            'counts' => [
                'trial' => Customer::query()->inState(CustomerState::Trial)->count(),
                'active' => Customer::query()->inState(CustomerState::Active)->count(),
                'locked' => Customer::query()->inState(CustomerState::Locked)->count(),
                'endingSoon' => Customer::query()->inState(CustomerState::Trial)
                    ->whereBetween('trial_ends_at', [now(), now()->addWeek()])->count(),
            ],
        ]);
    }

    public function show(Request $request, Access $access, Customer $customer): Response
    {
        return Inertia::render('presenter/show', [
            'customer' => [
                ...$this->summary($customer),
                'contact' => $customer->contact_name,
                'whatsapp' => $customer->whatsapp,
                'email' => $customer->email,
                'churchAddress' => $customer->church_address,
                'churchLink' => $customer->church_link,
                'churchNote' => $customer->church_note,
                'churchCheckedAt' => $customer->church_checked_at?->toIso8601String(),
                'registeredAt' => $customer->created_at->toIso8601String(),
                'trialEndsAt' => $customer->trial_ends_at->toIso8601String(),
                'paidUntil' => $customer->paid_until?->toIso8601String(),
                // Only the ends; the whole code is a separate, logged request.
                'maskedKey' => $customer->license_key === null
                    ? null
                    : substr($customer->license_key, 0, 7).'-••••-••••-'.substr($customer->license_key, -4),
                'hardwareId' => $customer->hardware_id,
                'pcName' => $customer->pc_name,
                'appVersion' => $customer->app_version,
                'lastSeenAt' => $customer->last_seen_at?->toIso8601String(),
            ],
            'invoices' => $customer->invoices()->latest('id')->limit(24)->get()->map(fn (Invoice $invoice) => PaymentsController::present($invoice)),
            'canSeeKey' => $access->isStaff($request->user()),
        ]);
    }

    /**
     * The whole license code. Kept in the history with the viewer's name.
     */
    public function key(Request $request, Access $access, History $history, Customer $customer): JsonResponse
    {
        $access->requireStaff($request->user());
        abort_if($customer->license_key === null, 404);

        $history->record('presenter.key.viewed', $customer, $customer->name);

        return response()->json(['key' => $customer->license_key])->header('Cache-Control', 'no-store');
    }

    /**
     * @return array<string, mixed>
     */
    private function summary(Customer $customer): array
    {
        return [
            'id' => $customer->id,
            'name' => $customer->name,
            'city' => $customer->city,
            'plan' => $customer->planKey()->label(),
            'isChurch' => $customer->type->value === 'church',
            'churchStatus' => $customer->church_status->value,
            'churchLabel' => $customer->church_status->label(),
            'state' => $customer->state()->value,
            'endsAt' => ($customer->paid_until ?? $customer->trial_ends_at)->toIso8601String(),
        ];
    }
}
