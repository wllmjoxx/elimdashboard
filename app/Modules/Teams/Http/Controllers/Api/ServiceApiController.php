<?php

namespace App\Modules\Teams\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Modules\Teams\Http\Requests\AddMembersRequest;
use App\Modules\Teams\Http\Requests\SaveRoleRequest;
use App\Modules\Teams\Http\Requests\UpdateMemberRequest;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Models\TeamRole;
use App\Modules\Teams\Support\Portals;
use App\Modules\Teams\Support\TeamAccess;
use App\Modules\Teams\Support\TeamActions;
use App\Modules\Teams\Support\TeamPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The Pelayanan portal for the app: same data and rules as the web pages.
 */
class ServiceApiController extends Controller
{
    public function __construct(
        private readonly TeamAccess $access,
        private readonly TeamActions $actions,
        private readonly TeamPresenter $presenter,
    ) {}

    /**
     * Portals plus the team list; the app calls this right after sign-in.
     */
    public function home(Request $request, Portals $portals): JsonResponse
    {
        return response()->json([
            'portals' => $portals->for($request->user()),
            ...$this->presenter->home($request->user()),
        ]);
    }

    public function profile(Request $request): JsonResponse
    {
        $this->actions->authorize($this->access->hasServiceAccess($request->user()));

        return response()->json(['servant' => $this->presenter->servant($request->user())]);
    }

    public function show(Request $request, Team $team): JsonResponse
    {
        $this->actions->authorize($this->access->canView($request->user(), $team));

        return response()->json(['team' => $this->presenter->detail($team, $request->user())]);
    }

    /** Who can be added, for the picker. */
    public function candidates(Request $request, Team $team): JsonResponse
    {
        $data = $request->validate(['cari' => ['nullable', 'string', 'max:100']]);

        return response()->json($this->actions->candidates($team, $request->user(), $data['cari'] ?? null));
    }

    /** Apps up to 1.3.3, which ask for typed addresses. */
    public function checkEmails(Request $request, Team $team): JsonResponse
    {
        $data = $request->validate(['emails' => ['required']]);

        return response()->json(['results' => $this->actions->check($team, $request->user(), $data['emails'])]);
    }

    public function addMembers(AddMembersRequest $request, Team $team): JsonResponse
    {
        return response()->json($this->actions->add($team, $request->user(), $request->validated()));
    }

    public function updateMember(UpdateMemberRequest $request, Team $team, TeamMember $member): JsonResponse
    {
        return response()->json(['message' => $this->actions->updateMember($team, $member, $request->user(), $request->validated())]);
    }

    public function resendInvite(Request $request, Team $team, TeamMember $member): JsonResponse
    {
        return response()->json(['message' => $this->actions->resendInvite($team, $member, $request->user())]);
    }

    public function removeMember(Request $request, Team $team, TeamMember $member): JsonResponse
    {
        return response()->json(['message' => $this->actions->removeMember($team, $member, $request->user())]);
    }

    public function storeRole(SaveRoleRequest $request, Team $team): JsonResponse
    {
        return response()->json(['message' => $this->actions->saveRole($team, null, $request->user(), $request->validated())], 201);
    }

    public function updateRole(SaveRoleRequest $request, Team $team, TeamRole $role): JsonResponse
    {
        return response()->json(['message' => $this->actions->saveRole($team, $role, $request->user(), $request->validated())]);
    }

    public function reviewRole(Request $request, Team $team, TeamRole $role): JsonResponse
    {
        $data = $request->validate([
            'decision' => ['required', 'in:approve,reject'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return response()->json(['message' => $this->actions->reviewRole($team, $role, $request->user(), $data['decision'] === 'approve', $data['note'] ?? null)]);
    }

    public function destroyRole(Request $request, Team $team, TeamRole $role): JsonResponse
    {
        return response()->json(['message' => $this->actions->deleteRole($team, $role, $request->user())]);
    }

    public function officerAccess(Request $request, Team $team): JsonResponse
    {
        $data = $request->validate(['abilities' => ['present', 'array'], 'abilities.*' => ['string']]);

        return response()->json(['message' => $this->actions->officerAccess($team, $request->user(), $data['abilities'])]);
    }
}
