<?php

namespace App\Modules\Schedules\Enums;

enum AssignmentStatus: string
{
    case Assigned = 'assigned';
    // Handed to someone else through a swap.
    case Swapped = 'swapped';
    // Covered by an approved leave (izin).
    case Excused = 'excused';

    public function label(): string
    {
        return match ($this) {
            self::Assigned => 'Bertugas',
            self::Swapped => 'Ditukar',
            self::Excused => 'Izin',
        };
    }
}
