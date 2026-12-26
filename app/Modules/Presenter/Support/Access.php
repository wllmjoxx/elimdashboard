<?php

namespace App\Modules\Presenter\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Presenter\Enums\StaffLevel;
use App\Modules\Presenter\Models\Staff;
use Illuminate\Database\Eloquent\Collection;

/**
 * Who may do what here. Checks the module's own list of people directly, not
 * through the Gate: a Superadmin passes every Gate check, but must not be
 * able to hand out free licenses alone.
 */
class Access
{
    public function level(?User $user): ?StaffLevel
    {
        return $user === null ? null : Staff::query()->where('user_id', $user->id)->first()?->level;
    }

    /**
     * Open the pages: anyone on the list, and Superadmin and Admin (read only).
     */
    public function canView(User $user): bool
    {
        return $this->level($user) !== null || $user->hasAnyRole([Role::Superadmin->value, Role::Admin->value]);
    }

    public function isStaff(?User $user): bool
    {
        return $this->level($user) !== null;
    }

    public function isApprover(?User $user): bool
    {
        return $this->level($user) === StaffLevel::Approver;
    }

    public function requireStaff(?User $user): void
    {
        abort_unless($this->isStaff($user), 403);
    }

    public function requireApprover(?User $user): void
    {
        abort_unless($this->isApprover($user), 403);
    }

    /**
     * Where this person's approval codes go: not the account's email, which
     * anyone with an open session could change.
     */
    public function codeEmail(User $user): string
    {
        return Staff::query()->where('user_id', $user->id)->firstOrFail()->email;
    }

    /**
     * Approvers with an account that still works.
     *
     * @return Collection<int, User>
     */
    public function approvers(): Collection
    {
        return User::query()
            ->whereIn('id', Staff::query()->where('level', StaffLevel::Approver->value)->select('user_id'))
            ->where('status', 'active')
            ->orderBy('name')
            ->get();
    }
}
