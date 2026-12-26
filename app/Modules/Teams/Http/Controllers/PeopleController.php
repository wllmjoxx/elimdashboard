<?php

namespace App\Modules\Teams\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Models\AuditLog;
use App\Modules\Members\Enums\MemberStatus;
use App\Modules\Members\Models\Member;
use App\Modules\Teams\Enums\TeamLevel;
use App\Modules\Teams\Enums\TeamMemberStatus;
use App\Modules\Teams\Models\Team;
use App\Modules\Teams\Models\TeamDivision;
use App\Modules\Teams\Models\TeamMember;
use App\Modules\Teams\Support\TeamActions;
use App\Modules\Teams\Support\TeamOversight;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * "Peran" on the Jemaat page: who is Gembala, Kepala Bidang, Koordinator,
 * Ketua or Anggota, across all teams. Superadmins are listed but made on the
 * server only (core:create-superadmin). Gembala is given by a Superadmin.
 */
class PeopleController extends Controller
{
    private const HEAD = 'head';

    public function __construct(private readonly TeamActions $actions) {}

    public function index(Request $request): JsonResponse
    {
        $by = $request->user();
        $rows = [];
        $add = function (?User $user, string $role, string $label, int $rank, ?int $target = null, ?string $where = null, bool $canRemove = true) use (&$rows, $by): void {
            if ($user === null) {
                return;
            }

            $rows[$user->id] ??= ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'rank' => 0, 'roles' => []];
            $rows[$user->id]['rank'] = max($rows[$user->id]['rank'], $rank);
            $rows[$user->id]['roles'][] = ['role' => $role, 'label' => $label, 'target' => $target, 'where' => $where, 'canRemove' => $canRemove && $user->id !== $by->id];
        };

        $global = Member::query()->inCurrentChurch()->with('roles:id,name')
            ->whereHas('roles', fn (Builder $role) => $role->whereIn('name', [Role::Superadmin->value, Role::Pastor->value]))
            ->get();

        foreach ([[Role::Superadmin, 200, false], [Role::Pastor, 150, $this->isSuperadmin($by)]] as [$role, $rank, $canRemove]) {
            foreach ($global->filter(fn (Member $member) => $member->roles->contains('name', $role->value)) as $member) {
                $add($member, $role->value, $role->label(), $rank, canRemove: $canRemove);
            }
        }

        $divisions = TeamDivision::query()->with('head:id,name,email')->orderBy('name')->get();
        $teams = Team::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'church_id']);

        foreach ($divisions as $division) {
            $add($division->head, self::HEAD, 'Kepala Bidang', 100, $division->id, $division->name);
        }

        $names = $teams->pluck('name', 'id');
        $members = TeamMember::query()->with('user:id,name,email')
            ->whereIn('team_id', $teams->modelKeys())
            ->where('status', TeamMemberStatus::Active->value)
            ->whereNotNull('user_id')
            ->get()
            ->sortByDesc(fn (TeamMember $member) => $member->level->rank());

        foreach ($members as $member) {
            $add($member->user, $member->level->value, $member->level->label(), $member->level->rank(), $member->team_id, $names[$member->team_id]);
        }

        return response()->json([
            'people' => collect($rows)->sortBy([['rank', 'desc'], ['name', 'asc']])->values(),
            'divisions' => $divisions->map(fn (TeamDivision $division) => ['id' => $division->id, 'name' => $division->name, 'head' => $division->head?->name]),
            'teams' => $teams->map(fn (Team $team) => ['id' => $team->id, 'name' => $team->name]),
            'canPastor' => $this->isSuperadmin($by),
        ]);
    }

    /**
     * Active accounts of the branch, to give a role to.
     */
    public function candidates(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('cari', ''));
        $like = '%'.addcslashes($search, '%_\\').'%';

        return response()->json(['people' => $this->accounts()
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $any) => $any
                ->whereRaw("name like ? escape '\\'", [$like])
                ->orWhereRaw("email like ? escape '\\'", [$like])))
            ->orderBy('name')
            ->limit(20)
            ->get()
            ->map(fn (Member $member) => ['id' => $member->id, 'name' => $member->name, 'email' => $member->email])]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $by = $request->user();
        $member = $this->accounts()->find($data['user_id'])
            ?? throw ValidationException::withMessages(['user_id' => 'Akun ini tidak aktif atau bukan dari cabang ini.']);

        if ($data['role'] === Role::Pastor->value) {
            abort_unless($this->isSuperadmin($by), 403, 'Hanya Superadmin yang dapat menetapkan Gembala.');

            if (! $member->hasRole(Role::Pastor->value)) {
                $member->assignRole(Role::Pastor->value);
                TeamOversight::tell(null, $member->church_id, $by, 'Gembala ditetapkan', "{$by->name} menjadikan {$member->name} Gembala.");
            }

            return back()->with('status', "{$member->name} sekarang Gembala.");
        }

        if ($data['role'] === self::HEAD) {
            $division = TeamDivision::query()->findOrFail($data['target']);
            $this->setHead($division, $member, $by);

            return back()->with('status', "{$member->name} sekarang Kepala Bidang {$division->name}.");
        }

        $team = Team::query()->findOrFail($data['target']);
        $level = TeamLevel::from($data['role']);
        $row = $team->members()->where('email', mb_strtolower($member->email))->where('status', '!=', TeamMemberStatus::Left->value)->first();

        if ($row !== null) {
            $this->actions->updateMember($team, $row, $by, ['level' => $level->value, 'team_role_id' => $row->team_role_id]);
        } elseif (! collect($this->actions->add($team, $by, ['emails' => [$member->email], 'level' => $level->value])['results'])->contains('canAdd', true)) {
            throw ValidationException::withMessages(['user_id' => 'Akun ini tidak bisa ditambahkan ke tim itu.']);
        }

        return back()->with('status', "{$member->name} sekarang {$level->label()} {$team->name}.");
    }

    public function destroy(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $by = $request->user();
        $member = Member::query()->inCurrentChurch()->findOrFail($data['user_id']);

        if ($member->id === $by->id) {
            throw ValidationException::withMessages(['user_id' => 'Peran Anda sendiri hanya bisa dicabut orang lain.']);
        }

        if ($data['role'] === Role::Pastor->value) {
            abort_unless($this->isSuperadmin($by), 403, 'Hanya Superadmin yang dapat mencabut Gembala.');
            $member->removeRole(Role::Pastor->value);
            TeamOversight::tell(null, $member->church_id, $by, 'Gembala dicabut', "{$by->name} mencabut peran Gembala dari {$member->name}.");
        } elseif ($data['role'] === self::HEAD) {
            $this->setHead(TeamDivision::query()->where('head_user_id', $member->id)->findOrFail($data['target']), null, $by);
        } else {
            $team = Team::query()->findOrFail($data['target']);
            $row = $team->members()->where('user_id', $member->id)->where('status', '!=', TeamMemberStatus::Left->value)->firstOrFail();
            $this->actions->removeMember($team, $row, $by);
        }

        return back()->with('status', "Peran {$member->name} dicabut.");
    }

    private function setHead(TeamDivision $division, ?Member $head, User $by): void
    {
        if ($division->head_user_id === $head?->id) {
            return;
        }

        $division->update(['head_user_id' => $head?->id]);
        AuditLog::record('teams.division.updated', $division);
        TeamOversight::tell(null, $division->church_id, $by, 'Kepala Bidang diubah', $head === null
            ? "{$by->name} mengosongkan Kepala Bidang {$division->name}."
            : "{$by->name} menjadikan {$head->name} Kepala Bidang {$division->name}.");
    }

    /**
     * @return array{user_id: int, role: string, target?: int|null}
     */
    private function validated(Request $request): array
    {
        return $request->validate([
            'user_id' => ['required', 'integer'],
            'role' => ['required', Rule::in([Role::Pastor->value, self::HEAD, ...array_column(TeamLevel::cases(), 'value')])],
            'target' => ['nullable', 'integer', Rule::requiredIf($request->input('role') !== Role::Pastor->value)],
        ], ['target.required' => $request->input('role') === self::HEAD ? 'Pilih bidangnya.' : 'Pilih timnya.', 'user_id.required' => 'Pilih orangnya.']);
    }

    /**
     * @return Builder<Member>
     */
    private function accounts(): Builder
    {
        return Member::query()->inCurrentChurch()->where('status', MemberStatus::Active->value)->whereNotNull('email_verified_at');
    }

    private function isSuperadmin(User $user): bool
    {
        return $user->hasRole(Role::Superadmin->value);
    }
}
