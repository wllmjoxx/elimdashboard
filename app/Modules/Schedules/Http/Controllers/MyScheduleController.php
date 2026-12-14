<?php

namespace App\Modules\Schedules\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\Swap;
use App\Modules\Schedules\Support\Leaves;
use App\Modules\Schedules\Support\ScheduleView;
use App\Modules\Schedules\Support\Swaps;
use App\Modules\Teams\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A servant's own schedule: duties, tukar jadwal and izin.
 */
class MyScheduleController extends Controller
{
    public function __construct(
        private readonly ScheduleView $view,
        private readonly Swaps $swaps,
        private readonly Leaves $leaves,
    ) {}

    public function index(Request $request): Response
    {
        return Inertia::render('schedules/mine', [
            ...$this->view->mine($request->user()),
            'flash' => $request->session()->get('status'),
        ]);
    }

    /** The servant's izin, each with its progress. */
    public function leaves(Request $request): Response
    {
        $mine = $this->view->mine($request->user());

        return Inertia::render('schedules/my-leaves', [
            'leaves' => $mine['leaves'],
            'teams' => $mine['teams'],
            'flash' => $request->session()->get('status'),
        ]);
    }

    /** Tukar jadwal the servant asked for or answered, each with its progress. */
    public function swaps(Request $request): Response
    {
        $mine = $this->view->mine($request->user());

        return Inertia::render('schedules/my-swaps', [
            'outgoing' => $mine['outgoing'],
            'answered' => $mine['answered'],
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function requestSwap(Request $request): RedirectResponse
    {
        $this->swapFrom($request);

        return back()->with('status', 'Permintaan tukar jadwal terkirim.');
    }

    public function answerSwap(Request $request, Swap $swap): RedirectResponse
    {
        $accept = $request->validate(['decision' => ['required', 'in:accept,decline']])['decision'] === 'accept';
        $this->swaps->answer($swap, $request->user(), $accept);

        return back()->with('status', $accept ? 'Tukar jadwal diterima. Ketua dan Koordinator sudah diberi tahu.' : 'Tukar jadwal ditolak.');
    }

    public function cancelSwap(Request $request, Swap $swap): RedirectResponse
    {
        $this->swaps->cancel($swap, $request->user());

        return back()->with('status', 'Permintaan tukar dibatalkan.');
    }

    public function requestLeave(Request $request): RedirectResponse
    {
        $leave = $this->leaveFrom($request);

        return back()->with('status', 'Izin terkirim'.($leave->is_sudden ? ' (tercatat mendadak).' : ($leave->is_late ? ' (lewat batas waktu, tercatat terlambat).' : '.')));
    }

    public function cancelLeave(Request $request, Leave $leave): RedirectResponse
    {
        $this->leaves->cancel($leave, $request->user());

        return back()->with('status', 'Izin dibatalkan.');
    }

    /**
     * Shared with the app. Warnings (double duty) stop the request unless
     * the sender confirms.
     */
    public function swapFrom(Request $request): Swap
    {
        $data = $request->validate([
            'assignment_id' => ['required', 'integer'],
            'target_user_id' => ['required', 'integer'],
            'target_assignment_id' => ['nullable', 'integer'],
            'message' => ['nullable', 'string', 'max:500'],
            'confirm' => ['sometimes', 'boolean'],
        ]);

        $assignment = Assignment::query()->with(['event', 'position'])->findOrFail($data['assignment_id']);
        $target = isset($data['target_assignment_id']) ? Assignment::query()->with('event')->find($data['target_assignment_id']) : null;
        $warnings = $this->swaps->warnings($assignment, (int) $data['target_user_id'], $target);

        if ($warnings !== [] && ! ($data['confirm'] ?? false)) {
            throw ValidationException::withMessages(['confirm' => implode(' ', $warnings).' Kirim tetap?']);
        }

        return $this->swaps->request($assignment, $request->user(), (int) $data['target_user_id'], $data['target_assignment_id'] ?? null, $data['message'] ?? null);
    }

    public function leaveFrom(Request $request): Leave
    {
        $data = $request->validate([
            'team_id' => ['required', 'integer'],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['required', 'date_format:Y-m-d'],
            'reason' => ['required', 'string', 'max:1000'],
        ], [], ['starts_on' => 'tanggal mulai', 'ends_on' => 'tanggal selesai', 'reason' => 'alasan']);

        $team = Team::query()->findOrFail($data['team_id']);

        return $this->leaves->request($team, $request->user(), Carbon::parse($data['starts_on']), Carbon::parse($data['ends_on']), $data['reason']);
    }
}
