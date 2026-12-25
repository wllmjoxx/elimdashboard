<?php

namespace App\Modules\Presenter\Enums;

/**
 * How often a customer pays.
 */
enum Billing: string
{
    case Monthly = 'monthly';
    case Yearly = 'yearly';

    public function label(): string
    {
        return match ($this) {
            self::Monthly => 'Bulanan',
            self::Yearly => 'Tahunan',
        };
    }
}
