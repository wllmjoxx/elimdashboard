<?php

namespace App\Modules\Teams\Enums;

enum TeamMemberStatus: string
{
    // Added by email; the person has no active account yet.
    case Invited = 'invited';
    case Active = 'active';
    case Left = 'left';

    public function label(): string
    {
        return match ($this) {
            self::Invited => 'Diundang',
            self::Active => 'Aktif',
            self::Left => 'Keluar',
        };
    }
}
