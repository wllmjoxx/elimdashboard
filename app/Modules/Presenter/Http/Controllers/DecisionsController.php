<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Support\Decisions;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

/**
 * Codes and approvals for branches, licenses, renewals, PICs and levels.
 * Who may decide what is in Support\Decisions.
 */
class DecisionsController extends Controller
{
    public function __construct(private readonly Decisions $decisions) {}

    public function code(Request $request, string $action, int $id): RedirectResponse
    {
        $this->decisions->sendCode($action, $id, $request->user());

        return back();
    }

    public function approve(Request $request, string $action, int $id): RedirectResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:12'],
            'pic_id' => [$action === 'pic' ? 'required' : 'exclude', 'integer'],
        ], [], ['code' => 'kode', 'pic_id' => 'PIC']);

        $this->decisions->approve($action, $id, $request->user(), $data['code'], $data);

        Inertia::flash('toast', ['type' => 'success', 'message' => match ($action) {
            'renew' => 'Lisensi diperpanjang.',
            'pic' => 'PIC diganti.',
            default => 'Disetujui.',
        }]);

        return back();
    }

    public function reject(Request $request, string $action, int $id): RedirectResponse
    {
        $reason = $request->validate(['reason' => ['nullable', 'string', 'max:300']], [], ['reason' => 'alasan'])['reason'] ?? null;

        $this->decisions->reject($action, $id, $request->user(), $reason);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Ditolak.']);

        return back();
    }
}
