<?php

namespace App\Modules\Presenter\Enums;

/**
 * Who a package is for; also the kind of customer.
 */
enum PlanKey: string
{
    case Church = 'church';
    case General = 'general';

    public function label(): string
    {
        return match ($this) {
            self::Church => 'Gereja',
            self::General => 'Umum',
        };
    }
}
