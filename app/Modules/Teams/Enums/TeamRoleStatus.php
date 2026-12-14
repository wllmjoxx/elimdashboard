<?php

namespace App\Modules\Teams\Enums;

/**
 * Custom roles made by a Ketua need the Koordinator's approval before they
 * give anyone access.
 */
enum TeamRoleStatus: string
{
    case Pending = 'pending';
    case Approved = 'approved';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Menunggu persetujuan',
            self::Approved => 'Disetujui',
            self::Rejected => 'Ditolak',
        };
    }
}
