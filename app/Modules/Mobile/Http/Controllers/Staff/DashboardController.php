<?php

namespace App\Modules\Mobile\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Support\Modules\ModuleRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The dashboard number cards (PRD 4.8) the account may see. The web link
 * stays in each card so the app can open the full panel.
 */
class DashboardController extends Controller
{
    public function __invoke(Request $request, ModuleRegistry $modules): JsonResponse
    {
        $web = rtrim((string) config('app.url'), '/');

        return response()->json([
            'cards' => array_map(fn (array $card) => [...$card, 'webUrl' => $web.$card['href']], $modules->dashboardCards($request->user())),
        ]);
    }
}
