<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Teams\Http\Requests\AddMembersRequest;
use App\Modules\Teams\Http\Requests\SaveRoleRequest;
use App\Modules\Teams\Http\Requests\UpdateMemberRequest;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;
use App\Modules\Teams\Support\TeamAccess;
use App\Modules\Teams\Support\TeamActions;
use App\Modules\Teams\Support\TeamPresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * One team, for everyone in it: members, custom roles and Pengurus access.
 * What each person may change follows TeamAccess.
 */
class TeamController extends Controller
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly TeamActions $actions,
        private readonly TeamPresenter $presenter,
    ) {}

    public function show(Request $request, Team $team): Response
    {
        abort_unless($this->access->canView($request->user(), $team), 403, 'Halaman ini khusus anggota tim '.$team->name.'. Minta Ketua atau Koordinator tim menambahkan Anda bila perlu akses.');

        return Inertia::render('teams/show', [
            'team' => $this->presenter->detail($team, $request->user()),
            'tab' => in_array($request->query('tab'), ['anggota', 'peran', 'akses'], true) ? $request->query('tab') : 'anggota',
            'emailCheck' => $request->session()->get('emailCheck'),
            'flash' => $request->session()->get('status'),
        ]);
    }

    public function checkEmails(Request $request, Team $team): RedirectResponse
    {
        $data = $request->validate(['emails' => ['required']]);

        return back()->with('emailCheck', [
            'emails' => is_array($data['emails']) ? implode("\n", $data['emails']) : $data['emails'],
            'results' => $this->actions->check($team, $request->user(), $data['emails']),
        ]);
    }

    public function addMembers(AddMembersRequest $request, Team $team): RedirectResponse
    {
        $result = $this->actions->add($team, $request->user(), $request->validated());

        return back()->with('status', $result['message']);
    }

    public function updateMember(UpdateMemberRequest $request, Team $team, TeamMember $member): RedirectResponse
    {
        return back()->with('status', $this->actions->updateMember($team, $member, $request->user(), $request->validated()));
    }

    public function resendInvite(Request $request, Team $team, TeamMember $member): RedirectResponse
    {
        return back()->with('status', $this->actions->resendInvite($team, $member, $request->user()));
    }

    public function removeMember(Request $request, Team $team, TeamMember $member): RedirectResponse
    {
        return back()->with('status', $this->actions->removeMember($team, $member, $request->user()));
    }

    public function storeRole(SaveRoleRequest $request, Team $team): RedirectResponse
    {
        return back()->with('status', $this->actions->saveRole($team, null, $request->user(), $request->validated()));
    }

    public function updateRole(SaveRoleRequest $request, Team $team, TeamRole $role): RedirectResponse
    {
        return back()->with('status', $this->actions->saveRole($team, $role, $request->user(), $request->validated()));
    }

    public function reviewRole(Request $request, Team $team, TeamRole $role): RedirectResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return back()->with('status', $this->actions->reviewRole($team, $role, $request->user(), $data['decision'] === 'approve', $data['note'] ?? null));
    }

    public function destroyRole(Request $request, Team $team, TeamRole $role): RedirectResponse
    {
        return back()->with('status', $this->actions->deleteRole($team, $role, $request->user()));
    }

    public function officerAccess(Request $request, Team $team): RedirectResponse
    {
        $data = $request->validate(['abilities' => ['present', 'array'], 'abilities.*' => ['string']]);

        return back()->with('status', $this->actions->officerAccess($team, $request->user(), $data['abilities']));
    }
}
