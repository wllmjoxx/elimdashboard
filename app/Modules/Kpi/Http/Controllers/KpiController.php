<?php

namespace App\Modules\Kpi\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Kpi\Enums\KpiNoteType;
use App\Modules\Kpi\Models\KpiNote;
use App\Modules\Kpi\Support\KpiNotes;
use App\Modules\Kpi\Support\KpiReport;
use App\Modules\Kpi\Support\KpiWeights;
use App\Modules\Kpi\Support\LeaderDashboard;
use App\Modules\Schedules\Support\ScheduleSettings;
use App\Modules\Teams\Enums\TeamAbility;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Support\TeamAccess;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Laporan KPI of a team, its weights and the leaders' notes. A report only:
 * there is no pay or verdict here, leaders decide.
 */
class KpiController extends Controller
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly KpiReport $report,
        private readonly KpiNotes $notes,
    ) {}

    public function dashboard(Request $request, LeaderDashboard $dashboard): Response
    {
        $month = KpiReport::month($request);

        return Inertia::render('kpi/dashboard', [
            ...$this->monthProps($month),
            'teams' => $dashboard->for($request->user(), $month),
        ]);
    }

    public function index(Request $request, Team $team): Response
    {
        return Inertia::render('kpi/team', [
            ...$this->teamData($request, $team),
            'flash' => $request->session()->get('status'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function teamData(Request $request, Team $team): array
    {
        $this->authorizeAbility($request, $team, TeamAbility::Kpi);
        $month = KpiReport::month($request);
        [$from, $to] = KpiReport::range($month);
        $tz = ScheduleSettings::timezone();
        $user = $request->user();

        return [
            'team' => ['id' => $team->id, 'name' => $team->name],
            ...$this->monthProps($month),
            ...$this->report->team($team, $month),
            'notes' => KpiNote::query()
                ->with(['user:id,name', 'author:id,name'])
                ->where('team_id', $team->id)
                ->whereBetween('occurred_on', [$from->copy()->setTimezone($tz)->toDateString(), $to->copy()->setTimezone($tz)->toDateString().' 23:59:59'])
                ->latest('occurred_on')
                ->get()
                ->map(fn (KpiNote $note) => [
                    'id' => $note->id,
                    'name' => $note->user?->name,
                    'type' => $note->type->value,
                    'typeLabel' => $note->type->label(),
                    'date' => $note->occurred_on->locale('id')->translatedFormat('j M Y'),
                    'note' => $note->note,
                    'author' => $note->author?->name,
                ])
                ->values(),
            'members' => $team->members()->with('user:id,name')
                ->where('status', TeamMemberStatus::Active->value)
                ->whereNotNull('user_id')
                ->get()
                ->map(fn ($m) => ['value' => (string) $m->user_id, 'label' => (string) $m->user?->name])
                ->sortBy('label')
                ->values(),
            'noteTypes' => KpiNoteType::options(),
            'can' => [
                'notes' => $this->access->can($user, $team, TeamAbility::Warnings),
                'weights' => $this->access->can($user, $team, TeamAbility::KpiWeights),
            ],
        ];
    }

    public function weights(Request $request, Team $team): RedirectResponse
    {
        $this->saveWeights($request, $team);

        return back()->with('status', 'Bobot KPI tersimpan.');
    }

    public function saveWeights(Request $request, Team $team): void
    {
        $this->authorizeAbility($request, $team, TeamAbility::KpiWeights);
        $data = $request->validate(KpiWeights::rules(), [], [
            'late_tiers.*.from' => 'menit telat',
            'late_tiers.*.points' => 'poin telat',
        ]);

        $settings = $team->settings ?? [];
        $settings['kpi'] = $data;
        $team->settings = $settings;
        $team->save();
        AuditLog::record('kpi.weights.updated', $team, $data);
    }

    public function storeNote(Request $request, Team $team): RedirectResponse
    {
        $this->addNote($request, $team);

        return back()->with('status', 'Catatan tersimpan dan petugas diberi tahu.');
    }

    public function addNote(Request $request, Team $team): KpiNote
    {
        $this->authorizeAbility($request, $team, TeamAbility::Warnings);

        return $this->notes->add($team, $request->user(), $request->validate(KpiNotes::rules(), [], [
            'user_id' => 'petugas',
            'occurred_on' => 'tanggal',
            'note' => 'catatan',
        ]));
    }

    public function destroyNote(Request $request, Team $team, KpiNote $note): RedirectResponse
    {
        $this->authorizeAbility($request, $team, TeamAbility::Warnings);
        abort_unless($note->team_id === $team->id, 404);
        $this->notes->remove($note);

        return back()->with('status', 'Catatan dihapus.');
    }

    private function authorizeAbility(Request $request, Team $team, TeamAbility $ability): void
    {
        abort_unless($this->access->can($request->user(), $team, $ability), 403, 'Anda tidak memiliki akses ini.');
    }

    /**
     * @return array<string, string>
     */
    private function monthProps(CarbonInterface $month): array
    {
        return [
            'month' => $month->format('Y-m'),
            'label' => $month->locale('id')->translatedFormat('F Y'),
            'previous' => $month->copy()->subMonthNoOverflow()->format('Y-m'),
            'next' => $month->copy()->addMonthNoOverflow()->format('Y-m'),
        ];
    }
}
