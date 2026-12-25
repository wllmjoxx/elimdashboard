<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Enums\PlanKey;
use App\Modules\Presenter\Models\Plan;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\History;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Prices and benefits. Approvers only, and never free: a price of zero would
 * be a free license.
 */
class PlansController extends Controller
{
    public const MIN_PRICE = 1_000;

    public const MAX_PRICE = 100_000_000;

    public function __construct(private readonly Access $access) {}

    public function index(Request $request): Response
    {
        return Inertia::render('presenter/plans', [
            'plans' => array_map(function (PlanKey $key) {
                $plan = Plan::for($key);

                return [
                    'key' => $key->value,
                    'name' => $key->label(),
                    'price' => $plan->monthly_price,
                    'freeMonths' => $plan->free_months,
                    'summary' => $plan->summary,
                    'bible' => $plan->bible,
                    'benefits' => $plan->benefits,
                ];
            }, PlanKey::cases()),
            'minPrice' => self::MIN_PRICE,
            'canEdit' => $this->access->isApprover($request->user()),
        ]);
    }

    public function update(Request $request, History $history, PlanKey $key): RedirectResponse
    {
        $this->access->requireApprover($request->user());

        $data = $request->validate([
            'price' => ['required', 'integer', 'min:'.self::MIN_PRICE, 'max:'.self::MAX_PRICE],
            'free_months' => ['required', 'integer', 'between:0,6'],
            'summary' => ['required', 'string', 'max:160'],
            'bible' => ['required', 'boolean'],
            'benefits' => ['present', 'array', 'max:12'],
            'benefits.*' => ['required', 'string', 'max:120'],
        ], [
            'price.min' => 'Harga minimal Rp 1.000.',
            'benefits.*.required' => 'Benefit tidak boleh kosong.',
        ], ['price' => 'harga', 'free_months' => 'bulan gratis', 'summary' => 'keterangan', 'benefits.*' => 'benefit']);

        $plan = Plan::for($key);
        $before = $plan->only(['monthly_price', 'free_months', 'summary', 'bible', 'benefits']);

        $plan->fill([
            'monthly_price' => $data['price'],
            'free_months' => $data['free_months'],
            'summary' => $data['summary'],
            'bible' => $data['bible'],
            'benefits' => array_values($data['benefits']),
        ])->save();

        $history->record('presenter.plan.updated', $plan, $key->label(), [
            'before' => $before,
            'after' => $plan->only(array_keys($before)),
        ], tellApprovers: true);

        Inertia::flash('toast', ['type' => 'success', 'message' => "Paket {$key->label()} tersimpan."]);

        return back();
    }
}
