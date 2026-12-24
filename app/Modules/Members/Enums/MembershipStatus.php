<?php

namespace App\Modules\Members\Enums;

/**
 * Church membership recorded by Admin (PRD 4.5).
 */
enum MembershipStatus: string
{
    case Member = 'member';
    case Sympathizer = 'sympathizer';
    case Moved = 'moved';

    public function label(): string
    {
        return match ($this) {
            self::Member => 'Jemaat',
            self::Sympathizer => 'Simpatisan',
            self::Moved => 'Pindah gereja',
        };
    }
}
