<?php

namespace App\Modules\Presenter\Enums;

/**
 * The team's check of a customer's church details. The church price needs Verified.
 */
enum ChurchStatus: string
{
    case None = 'none';
    case Pending = 'pending';
    case Verified = 'verified';
    case Rejected = 'rejected';

    public function label(): string
    {
        return match ($this) {
            self::None => 'Belum ada data',
            self::Pending => 'Menunggu',
            self::Verified => 'Terverifikasi',
            self::Rejected => 'Ditolak',
        };
    }
}
