<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\ChurchStatus;
use App\Modules\Presenter\Models\Customer;
use App\Modules\Presenter\Notifications\ChurchChecked;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\History;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The team checks that a customer really is a church before the church price
 * applies. The trial does not wait for this.
 */
class ChurchChecksController extends Controller
{
    public function __construct(private readonly Access $access, private readonly History $history) {}

    public function index(Request $request): Response
    {
        $tabs = [ChurchStatus::Pending, ChurchStatus::Verified, ChurchStatus::Rejected];
        $status = ChurchStatus::tryFrom((string) $request->query('status'));
        $status = in_array($status, $tabs, true) ? $status : ChurchStatus::Pending;

        $counts = Customer::query()->selectRaw('church_status, count(*) as total')->groupBy('church_status')->toBase()->pluck('total', 'church_status');

        return Inertia::render('presenter/churches', [
            'status' => $status->value,
            'statuses' => array_map(fn (ChurchStatus $item) => [
                'value' => $item->value,
                'label' => $item->label(),
                'count' => (int) ($counts[$item->value] ?? 0),
            ], $tabs),
            'churches' => Customer::query()
                ->where('church_status', $status->value)
                ->orderBy('id', $status === ChurchStatus::Pending ? 'asc' : 'desc')
                ->paginate(25)
                ->withQueryString()
                ->through(fn (Customer $customer) => [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'address' => $customer->church_address,
                    'link' => $customer->church_link,
                    'contact' => $customer->contact_name,
                    'whatsapp' => $customer->whatsapp,
                    'note' => $customer->church_note,
                    'registeredAt' => $customer->created_at->toIso8601String(),
                ]),
            'canDecide' => $this->access->isStaff($request->user()),
        ]);
    }

    public function verify(Request $request, Customer $customer): RedirectResponse
    {
        return $this->decide($request, $customer, ChurchStatus::Verified, null);
    }

    public function reject(Request $request, Customer $customer): RedirectResponse
    {
        $reason = $request->validate(['reason' => ['required', 'string', 'max:300']], [], ['reason' => 'alasan'])['reason'];

        return $this->decide($request, $customer, ChurchStatus::Rejected, $reason);
    }

    private function decide(Request $request, Customer $customer, ChurchStatus $status, ?string $reason): RedirectResponse
    {
        $this->access->requireStaff($request->user());

        DB::transaction(function () use ($request, $customer, $status, $reason) {
            $customer = Customer::query()->whereKey($customer->id)->lockForUpdate()->firstOrFail();
            abort_unless($customer->church_status === ChurchStatus::Pending, 409);

            $customer->forceFill([
                'church_status' => $status,
                'church_note' => $reason,
                'church_checked_by' => $request->user()->id,
                'church_checked_at' => now(),
            ])->save();

            $this->history->record("presenter.church.{$status->value}", $customer, $customer->name, array_filter(['reason' => $reason]));
        });

        Notification::route('mail', $customer->email)
            ->notify(new ChurchChecked($customer->name, route('presenter.public.tiers', $customer->code), $reason));

        Inertia::flash('toast', ['type' => 'success', 'message' => $status === ChurchStatus::Verified ? "{$customer->name} terverifikasi." : "Data {$customer->name} ditolak."]);

        return back();
    }
}
