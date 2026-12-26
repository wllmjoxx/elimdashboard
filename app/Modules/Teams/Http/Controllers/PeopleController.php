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
use App\Modules\Teams\Support\PeopleRoles;
use App\Modules\Teams\Support\TeamActions;
use App\Modules\Teams\Support\TeamOversight;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * "Role" on the Pengguna page: makes someone Admin, Gembala, Kepala Bidang,
 * Koordinator, Ketua or Anggota, or takes it away. Superadmins are made on
 * the server only (core:create-superadmin); see PeopleRoles::gives().
 */
class PeopleController extends Controller
{
    /** Roles for the whole branch; the others belong to a bidang or team. */
    private const GLOBAL = [Role::Admin, Role::Pastor];

    public function __construct(private readonly TeamActions $actions, private readonly PeopleRoles $roles) {}

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $by = $request->user();
        $member = $this->accounts()->find($data['user_id'])
            ?? throw ValidationException::withMessages(['user_id' => 'Akun ini tidak aktif atau bukan dari cabang ini.']);

        $this->mayChange($by, $member);
        $role = Role::tryFrom($data['role']);

        if ($role !== null && in_array($role, self::GLOBAL, true)) {
            $this->mayGive($by, $role);

            if (! $member->hasRole($role->value)) {
                $member->assignRole($role->value);
                TeamOversight::tell(null, $member->church_id, $by, "{$role->label()} ditetapkan", "{$by->name} menjadikan {$member->name} {$role->label()}.");
            }

            return back()->with('status', "{$member->name} sekarang {$role->label()}.");
        }

        if ($data['role'] === PeopleRoles::HEAD) {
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
            throw ValidationException::withMessages(['user_id' => 'Role Anda sendiri hanya bisa dicabut orang lain.']);
        }

        $this->mayChange($by, $member);
        $role = Role::tryFrom($data['role']);

        if ($role !== null && in_array($role, self::GLOBAL, true)) {
            $this->mayGive($by, $role);
            $member->removeRole($role->value);
            TeamOversight::tell(null, $member->church_id, $by, "{$role->label()} dicabut", "{$by->name} mencabut role {$role->label()} dari {$member->name}.");
        } elseif ($data['role'] === PeopleRoles::HEAD) {
            $this->setHead(TeamDivision::query()->where('head_user_id', $member->id)->findOrFail($data['target']), null, $by);
        } else {
            $team = Team::query()->findOrFail($data['target']);
            $row = $team->members()->where('user_id', $member->id)->where('status', '!=', TeamMemberStatus::Left->value)->firstOrFail();
            $this->actions->removeMember($team, $row, $by);
        }

        return back()->with('status', "Role {$member->name} dicabut.");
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
            'role' => ['required', Rule::in([...array_column(self::GLOBAL, 'value'), PeopleRoles::HEAD, ...array_column(TeamLevel::cases(), 'value')])],
            'target' => ['nullable', 'integer', Rule::requiredIf(! in_array($request->input('role'), array_column(self::GLOBAL, 'value'), true))],
        ], ['target.required' => $request->input('role') === PeopleRoles::HEAD ? 'Pilih bidangnya.' : 'Pilih timnya.', 'user_id.required' => 'Pilih orangnya.']);
    }

    /**
     * @return Builder<Member>
     */
    private function accounts(): Builder
    {
        return Member::query()->inCurrentChurch()->where('status', MemberStatus::Active->value)->whereNotNull('email_verified_at');
    }

    private function mayChange(User $by, User $target): void
    {
        abort_unless($this->roles->canChange($by, $target), 403, 'Role Superadmin hanya bisa diubah Superadmin.');
    }

    private function mayGive(User $by, Role $role): void
    {
        abort_unless(in_array($role, $this->roles->gives($by), true), 403, "Anda tidak dapat mengatur role {$role->label()}.");
    }
}
