<?php

namespace App\Modules\Presenter\Enums;

/**
 * What the customer can do now, worked out from the dates.
 */
enum CustomerState: string
{
    case Trial = 'trial';
    case Active = 'active';
    case Locked = 'locked';

    public function label(): string
    {
        return match ($this) {
            self::Trial => 'Trial',
            self::Active => 'Aktif',
            self::Locked => 'Terkunci',
        };
    }
}
