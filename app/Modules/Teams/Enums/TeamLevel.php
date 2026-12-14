<?php

namespace App\Modules\Teams\Enums;

/**
 * A person's place in a team. Kepala Bidang sits above every team of a
 * division and is stored on the division, not here.
 */
enum TeamLevel: string
{
    case Coordinator = 'coordinator';
    case Leader = 'leader';
    case Officer = 'officer';
    case Member = 'member';

    public function label(): string
    {
        return match ($this) {
            self::Coordinator => 'Koordinator',
            self::Leader => 'Ketua Tim',
            self::Officer => 'Pengurus',
            self::Member => 'Anggota',
        };
    }

    /**
     * Higher is more senior. Kepala Bidang and Admin count as 100.
     */
    public function rank(): int
    {
        return match ($this) {
            self::Coordinator => 40,
            self::Leader => 30,
            self::Officer => 20,
            self::Member => 10,
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $level) => ['value' => $level->value, 'label' => $level->label()], self::cases());
    }
}
