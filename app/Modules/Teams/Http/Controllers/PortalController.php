<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Teams\Support\Portals;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Masuk sebagai": Jemaat, Pelayanan or Staf, for people with more than one.
 */
class PortalController extends Controller
{
    public function create(Request $request, Portals $portals): Response|RedirectResponse
    {
        $options = $portals->for($request->user());

        if (count($options) === 1) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('teams/auth/portal', [
            'portals' => $options,
            'current' => $portals->current($request),
        ]);
    }

    public function store(Request $request, Portals $portals): RedirectResponse
    {
        $portal = $request->validate([
            'portal' => ['required', Rule::in($portals->keys($request->user()))],
        ])['portal'];

        $request->session()->put(Portals::SESSION_KEY, $portal);

        return redirect()->to($portals->home($portal));
    }
}
