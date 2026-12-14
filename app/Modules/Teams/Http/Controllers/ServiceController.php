<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Teams\Support\TeamPresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The Pelayanan portal: the servant's home and own profile.
 */
class ServiceController extends Controller
{
    public function home(Request $request, TeamPresenter $presenter): Response
    {
        return Inertia::render('teams/home', [
            ...$presenter->home($request->user()),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function profile(Request $request, TeamPresenter $presenter): Response
    {
        return Inertia::render('teams/profile', [
            'servant' => $presenter->servant($request->user()),
        ]);
    }
}
