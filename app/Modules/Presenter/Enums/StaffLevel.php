<?php

namespace App\Modules\Presenter\Enums;

/**
 * Someone's level in this module. Separate from the site's roles: a Superadmin without a level cannot approve anything.
 */
enum StaffLevel: string
{
    case Approver = 'approver';
    case Requester = 'requester';

    public function label(): string
    {
        return match ($this) {
            self::Approver => 'Penyetuju',
            self::Requester => 'Pengaju',
        };
    }
}
