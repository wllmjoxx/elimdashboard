<?php

namespace App\Modules\Kpi\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Kpi\Http\Controllers\KpiController;
use App\Modules\Kpi\Support\KpiReport;
use App\Modules\Kpi\Support\LeaderDashboard;
use App\Modules\Teams\Models\Team;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Laporan KPI for the app (read, notes and weights).
 */
class KpiApiController extends Controller
{
    public function dashboard(Request $request, LeaderDashboard $dashboard): JsonResponse
    {
        $month = KpiReport::month($request);

        return response()->json([
            'month' => $month->format('Y-m'),
            'label' => $month->locale('id')->translatedFormat('F Y'),
            'previous' => $month->copy()->subMonthNoOverflow()->format('Y-m'),
            'next' => $month->copy()->addMonthNoOverflow()->format('Y-m'),
            'teams' => $dashboard->for($request->user(), $month),
        ]);
    }

    public function team(Request $request, Team $team, KpiController $web): JsonResponse
    {
        return response()->json($web->teamData($request, $team));
    }

    public function storeNote(Request $request, Team $team, KpiController $web): JsonResponse
    {
        $web->addNote($request, $team);

        return response()->json(['message' => 'Catatan tersimpan dan petugas diberi tahu.'], 201);
    }
}
