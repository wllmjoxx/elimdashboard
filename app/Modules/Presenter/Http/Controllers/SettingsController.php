<?php

namespace App\Modules\Presenter\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Presenter\Models\Setting;
use App\Modules\Presenter\Support\Access;
use App\Modules\Presenter\Support\History;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function __construct(private readonly Access $access) {}

    public function index(Request $request): Response
    {
        return Inertia::render('presenter/settings', [
            'settings' => Setting::values(),
            'canEdit' => $this->access->isApprover($request->user()),
        ]);
    }

    public function update(Request $request, History $history): RedirectResponse
    {
        $this->access->requireApprover($request->user());

        // Tight limits: long trials or grace periods are free licenses too.
        $data = array_map(intval(...), $request->validate([
            'trial_days' => ['required', 'integer', 'between:1,60'],
            'offline_days' => ['required', 'integer', 'between:1,30'],
            'late_days' => ['required', 'integer', 'between:0,14'],
            'open_while_checking' => ['required', 'boolean'],
        ], [], ['trial_days' => 'lama trial', 'offline_days' => 'batas tanpa internet', 'late_days' => 'tenggang telat bayar']));

        $before = Setting::values();
        Setting::store($data);

        $history->record('presenter.settings.updated', null, 'Pengaturan', ['before' => $before, 'after' => $data], tellApprovers: true);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Pengaturan tersimpan.']);

        return back();
    }
}
