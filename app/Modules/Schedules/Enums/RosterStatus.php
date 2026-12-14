<?php

namespace App\Modules\Schedules\Enums;

/**
 * A month's schedule: drafted by the team, then approved by both the Ketua
 * and the Koordinator before the servants see it.
 */
enum RosterStatus: string
{
    case Draft = 'draft';
    case Submitted = 'submitted';
    case Published = 'published';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draf',
            self::Submitted => 'Menunggu persetujuan',
            self::Published => 'Terbit',
            self::Rejected => 'Perlu diperbaiki',
        };
    }

    public function editable(): bool
    {
        return $this !== self::Submitted;
    }
}
