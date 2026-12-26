<?php

namespace App\Modules\Attendance\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Attendance\Http\Controllers\MyAttendanceController;
use App\Modules\Attendance\Http\Controllers\TeamAttendanceController;
use App\Modules\Attendance\Support\AttendanceView;
use App\Modules\Attendance\Support\CheckIns;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Teams\Models\Team;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceApiController extends Controller
{
    public function __construct(
        private readonly AttendanceView $view,
        private readonly CheckIns $checkIns,
    ) {}

    public function mine(Request $request): JsonResponse
    {
        return response()->json(['duties' => $this->view->mine($request->user())]);
    }

    public function confirm(Request $request, Assignment $assignment): JsonResponse
    {
        abort_unless($assignment->user_id === $request->user()->id, 403);
        $this->checkIns->confirm($assignment, 'app');

        return response()->json(['message' => 'Terima kasih, kehadiran Anda terkonfirmasi.']);
    }

    public function check(Request $request, Assignment $assignment, MyAttendanceController $web): JsonResponse
    {
        abort_unless($assignment->user_id === $request->user()->id, 403);

        return response()->json($this->checkIns->check($assignment, $web->location($request), $request->ip()));
    }

    public function checkIn(Request $request, Assignment $assignment, MyAttendanceController $web): JsonResponse
    {
        $checkin = $this->checkIns->checkIn($assignment, $request->user(), $web->location($request), $request->ip());

        return response()->json([
            'message' => $checkin->late_minutes > 0 ? "Absen tercatat, telat {$checkin->late_minutes} menit." : 'Absen tercatat, tepat waktu. Terima kasih!',
            'lateMinutes' => $checkin->late_minutes,
        ], 201);
    }

    public function request(Request $request, Assignment $assignment, MyAttendanceController $web): JsonResponse
    {
        return response()->json(['message' => $web->requestFrom($request, $assignment)], 201);
    }

    public function team(Request $request, Team $team, TeamAttendanceController $web): JsonResponse
    {
        $web->authorizeTeam($request, $team);
        $month = $web->month($request);

        return response()->json([
            'team' => ['id' => $team->id, 'name' => $team->name],
            'month' => $month->format('Y-m'),
            'label' => $month->locale('id')->translatedFormat('F Y'),
            ...$this->view->team($team, $month),
        ]);
    }
}
