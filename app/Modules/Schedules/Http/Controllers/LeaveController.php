<?php

namespace App\Modules\Schedules\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Support\Leaves;
use App\Modules\Schedules\Support\ScheduleView;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Izin of a team, for those who may approve it.
 */
class LeaveController extends Controller
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly Leaves $leaves,
        private readonly ScheduleView $view,
    ) {}

    public function index(Request $request, Team $team): Response
    {
        $this->authorizeReview($request, $team);

        return Inertia::render('schedules/leaves', [
            'team' => ['id' => $team->id, 'name' => $team->name],
            ...$this->list($team),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function review(Request $request, Team $team, Leave $leave): RedirectResponse
    {
        $this->authorizeReview($request, $team);
        abort_unless($leave->team_id === $team->id, 404);
        $data = $request->validate(['decision' => ['required', 'in:approve,reject'], 'note' => ['nullable', 'string', 'max:1000']]);

        $this->leaves->review($leave, $request->user(), $data['decision'] === 'approve', $data['note'] ?? null);

        return back()->with('status', $data['decision'] === 'approve' ? 'Izin disetujui.' : 'Izin ditolak.');
    }

    /**
     * @return array{pending: mixed, decided: mixed}
     */
    public function list(Team $team): array
    {
        $query = fn () => Leave::query()->with('user:id,name')->where('team_id', $team->id);

        return [
            'pending' => $query()->where('status', LeaveStatus::Pending->value)->orderBy('starts_on')->get()->map(fn (Leave $l) => $this->view->leave($l)),
            'decided' => $query()->with('reviewer:id,name')->whereIn('status', [LeaveStatus::Approved->value, LeaveStatus::Rejected->value])->latest('reviewed_at')->limit(30)->get()->map(fn (Leave $l) => $this->view->leave($l)),
        ];
    }

    public function authorizeReview(Request $request, Team $team): void
    {
        abort_unless($this->access->can($request->user(), $team, TeamAbility::Leave), 403, 'Anda tidak memiliki akses menyetujui izin.');
    }
}
