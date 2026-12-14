<?php

namespace App\Modules\Schedules\Enums;

enum SwapStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case Declined = 'declined';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Menunggu jawaban',
            self::Accepted => 'Diterima',
            self::Declined => 'Ditolak',
            self::Cancelled => 'Dibatalkan',
        };
    }
}
