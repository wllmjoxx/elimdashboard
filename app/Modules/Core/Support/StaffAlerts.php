<?php

namespace App\Modules\Core\Support;

use App\Models\User;
use App\Modules\Core\Enums\Role;
use App\Modules\Core\Notifications\StaffAlert;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Notification;

/**
 * Tells the people who can act on it: everyone with the permission in that
 * branch, and Superadmins.
 */
class StaffAlerts
{
    public static function send(string $permission, ?int $churchId, StaffAlert $alert, ?int $exceptUserId = null): void
    {
        // Seeding and imports are not news.
        if (app()->runningInConsole() && ! app()->runningUnitTests()) {
            return;
        }

        // Never in the way of the visitor who just sent something.
        rescue(function () use ($permission, $churchId, $alert, $exceptUserId): void {
            $holds = fn (Builder $query) => $query->where('name', $permission);

            $people = User::query()
                ->when($exceptUserId !== null, fn (Builder $query) => $query->whereKeyNot($exceptUserId))
                ->where(fn (Builder $query) => $query
                    ->whereHas('roles', fn (Builder $role) => $role->where('name', Role::Superadmin->value))
                    ->orWhere(fn (Builder $staff) => $staff
                        ->when($churchId !== null, fn (Builder $query) => $query->where('church_id', $churchId))
                        ->where(fn (Builder $query) => $query
                            ->whereHas('permissions', $holds)
                            ->orWhereHas('roles.permissions', $holds))))
                ->get();

            Notification::send($people, $alert);
        });
    }
}
