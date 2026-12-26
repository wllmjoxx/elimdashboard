<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Support\TeamInvites;
use App\Modules\Teams\Support\TeamOversight;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Superadmin/Admin: bidang, teams, and who leads them. Everything inside a
 * team (members, roles) is managed on the team page.
 */
class TeamsController extends Controller
{
    public function index(Request $request): Response
    {
        $leaders = TeamMember::query()
            ->with('user:id,name')
            ->whereIn('level', [TeamLevel::Coordinator->value, TeamLevel::Leader->value])
            ->where('status', '!=', TeamMemberStatus::Left->value)
            ->get()
            ->groupBy('team_id');

        return Inertia::render('teams/index', [
            'divisions' => TeamDivision::query()->with('head:id,name,email')->withCount('teams')->orderBy('name')->get()
                ->map(fn (TeamDivision $division) => [
                    'id' => $division->id,
                    'name' => $division->name,
                    'head' => $division->head ? ['name' => $division->head->name, 'email' => $division->head->email] : null,
                    'teams' => $division->teams_count,
                ]),
            'teams' => Team::query()->with('division:id,name')->withCount('currentMembers')->orderBy('name')->get()
                ->map(fn (Team $team) => [
                    'id' => $team->id,
                    'name' => $team->name,
                    'description' => $team->description,
                    'divisionId' => $team->division_id,
                    'division' => $team->division?->name,
                    'isActive' => $team->is_active,
                    'members' => $team->current_members_count,
                    'coordinators' => $this->names($leaders->get($team->id), TeamLevel::Coordinator),
                    'leaders' => $this->names($leaders->get($team->id), TeamLevel::Leader),
                ]),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function storeDivision(Request $request): RedirectResponse
    {
        $data = $this->validateDivision($request);
        $division = TeamDivision::query()->create($data);

        AuditLog::record('teams.division.created', $division);

        return back()->with('status', "Bidang {$division->name} dibuat.");
    }

    public function updateDivision(Request $request, TeamDivision $division): RedirectResponse
    {
        $before = $division->head_user_id;
        $division->update($this->validateDivision($request));

        if ($division->head_user_id !== $before) {
            $head = $division->head()->first();
            TeamOversight::tell(null, $division->church_id, $request->user(), 'Kepala Bidang diubah', $head === null
                ? "{$request->user()->name} mengosongkan Kepala Bidang {$division->name}."
                : "{$request->user()->name} menjadikan {$head->name} Kepala Bidang {$division->name}.");
        }

        AuditLog::record('teams.division.updated', $division);

        return back()->with('status', "Bidang {$division->name} diperbarui.");
    }

    public function destroyDivision(TeamDivision $division): RedirectResponse
    {
        AuditLog::record('teams.division.deleted', $division, ['name' => $division->name]);
        $division->delete();

        return back()->with('status', "Bidang {$division->name} dihapus. Timnya tetap ada tanpa bidang.");
    }

    public function store(Request $request, TeamInvites $invites): RedirectResponse
    {
        $data = $this->validateTeam($request) + $request->validate([
            'coordinator_email' => ['nullable', 'email'],
            'leader_email' => ['nullable', 'email'],
        ]);

        $team = Team::query()->create([
            'name' => $data['name'],
            'description' => $data['description'] ?? null,
            'division_id' => $data['division_id'] ?? null,
        ]);

        AuditLog::record('teams.team.created', $team);

        foreach ([TeamLevel::Coordinator->value => 'coordinator_email', TeamLevel::Leader->value => 'leader_email'] as $level => $field) {
            if (filled($data[$field] ?? null)) {
                $invites->add($team, [mb_strtolower($data[$field])], TeamLevel::from($level), null, $request->user());
            }
        }

        return to_route('teams.show', $team)->with('status', "Tim {$team->name} dibuat. Tambahkan anggotanya di sini.");
    }

    public function update(Request $request, Team $team): RedirectResponse
    {
        $data = $this->validateTeam($request) + $request->validate(['is_active' => ['sometimes', 'boolean']]);
        $team->update($data);

        AuditLog::record('teams.team.updated', $team);

        return back()->with('status', "Tim {$team->name} diperbarui.");
    }

    /**
     * @return array<string, mixed>
     */
    private function validateDivision(Request $request): array
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'head_email' => ['nullable', 'email'],
        ], [], ['name' => 'nama bidang', 'head_email' => 'email Kepala Bidang']);

        $head = null;

        if (filled($data['head_email'] ?? null)) {
            $head = Member::query()->where('email', mb_strtolower($data['head_email']))->first();

            if ($head === null || $head->status !== MemberStatus::Active) {
                throw ValidationException::withMessages(['head_email' => 'Kepala Bidang harus punya akun aktif. Minta orangnya mendaftar dulu.']);
            }
        }

        return ['name' => $data['name'], 'head_user_id' => $head?->id];
    }

    /**
     * @return array<string, mixed>
     */
    private function validateTeam(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'division_id' => ['nullable', 'integer', Rule::exists('team_divisions', 'id')],
        ], [], ['name' => 'nama tim', 'description' => 'keterangan', 'division_id' => 'bidang']);
    }

    /**
     * @param  Collection<int, TeamMember>|null  $rows
     * @return list<string>
     */
    private function names($rows, TeamLevel $level): array
    {
        return collect($rows)->where('level', $level)->map(fn (TeamMember $row) => $row->user->name ?? $row->email)->values()->all();
    }
}
