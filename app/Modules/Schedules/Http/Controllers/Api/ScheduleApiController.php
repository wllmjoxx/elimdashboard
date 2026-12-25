<?php

namespace App\Modules\Schedules\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Schedules\Http\Controllers\LeaveController;
use App\Modules\Schedules\Http\Controllers\MyScheduleController;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Roster;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Support\Leaves;
use App\Modules\Schedules\Support\Rosters;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Schedules\Support\ScheduleView;
use App\Modules\Schedules\Support\Swaps;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/**
 * Schedules in the app: own duties, swaps, izin, and for Ketua and
 * Koordinator the month to approve and izin to decide. Building the month
 * (positions, Excel) stays on the web.
 */
class ScheduleApiController extends Controller
{
    public function __construct(
        private readonly ScheduleView $view,
        private readonly Swaps $swaps,
        private readonly Leaves $leaves,
        private readonly Rosters $rosters,
        private readonly TeamAccess $access,
    ) {}

    public function mine(Request $request): JsonResponse
    {
        abort_unless($this->access->hasServiceAccess($request->user()), 403, 'Anda belum tercatat di tim pelayanan.');

        return response()->json($this->view->mine($request->user()));
    }

    public function requestSwap(Request $request, MyScheduleController $web): JsonResponse
    {
        $web->swapFrom($request);

        return response()->json(['message' => 'Request Switch Schedule terkirim.'], 201);
    }

    public function answerSwap(Request $request, Swap $swap): JsonResponse
    {
        $accept = $request->validate(['decision' => ['required', 'in:accept,decline']])['decision'] === 'accept';
        $this->swaps->answer($swap, $request->user(), $accept);

        return response()->json(['message' => $accept ? 'Switch Schedule diterima.' : 'Switch Schedule ditolak.']);
    }

    public function cancelSwap(Request $request, Swap $swap): JsonResponse
    {
        $this->swaps->cancel($swap, $request->user());

        return response()->json(['message' => 'Request Switch Schedule dibatalkan.']);
    }

    public function requestLeave(Request $request, MyScheduleController $web): JsonResponse
    {
        $leave = $web->leaveFrom($request);

        return response()->json(['message' => 'Izin terkirim.', 'leave' => $this->view->leave($leave)], 201);
    }

    public function cancelLeave(Request $request, Leave $leave): JsonResponse
    {
        $this->leaves->cancel($leave, $request->user());

        return response()->json(['message' => 'Izin dibatalkan.']);
    }

    public function roster(Request $request, Team $team): JsonResponse
    {
        $roster = $this->find($request, $team);
        abort_unless($roster->exists && $this->view->canSee($request->user(), $team, $roster), 403, 'Jadwal bulan ini belum terbit.');

        return response()->json(['team' => ['id' => $team->id, 'name' => $team->name], 'roster' => $this->view->roster($team, $roster, $request->user())]);
    }

    public function approve(Request $request, Team $team): JsonResponse
    {
        $roster = $this->find($request, $team);
        abort_unless($roster->exists, 404);
        $this->rosters->approve($roster, $request->user());

        return response()->json(['message' => $roster->isPublished() ? 'Jadwal disetujui dan terbit.' : 'Persetujuan Anda tercatat.']);
    }

    public function reject(Request $request, Team $team): JsonResponse
    {
        $roster = $this->find($request, $team);
        abort_unless($roster->exists, 404);
        $note = $request->validate(['note' => ['required', 'string', 'max:1000']], [], ['note' => 'catatan'])['note'];
        $this->rosters->reject($roster, $request->user(), $note);

        return response()->json(['message' => 'Jadwal dikembalikan untuk diperbaiki.']);
    }

    public function leaves(Request $request, Team $team, LeaveController $web): JsonResponse
    {
        $web->authorizeReview($request, $team);

        return response()->json($web->list($team));
    }

    public function reviewLeave(Request $request, Team $team, Leave $leave, LeaveController $web): JsonResponse
    {
        $web->authorizeReview($request, $team);
        abort_unless($leave->team_id === $team->id, 404);
        $data = $request->validate(['decision' => ['required', 'in:approve,reject'], 'note' => ['nullable', 'string', 'max:1000']]);
        $this->leaves->review($leave, $request->user(), $data['decision'] === 'approve', $data['note'] ?? null);

        return response()->json(['message' => $data['decision'] === 'approve' ? 'Izin disetujui.' : 'Izin ditolak.']);
    }

    private function find(Request $request, Team $team): Roster
    {
        abort_unless($this->access->canView($request->user(), $team), 403);

        $value = (string) $request->query('bulan', '');
        $tz = ScheduleSettings::timezone();
        $month = preg_match('/^\d{4}-\d{2}$/', $value) ? Carbon::createFromFormat('Y-m-d', "{$value}-01", $tz) : now($tz)->addMonthNoOverflow();

        return Rosters::find($team, $month)->setRelation('team', $team);
    }
}
