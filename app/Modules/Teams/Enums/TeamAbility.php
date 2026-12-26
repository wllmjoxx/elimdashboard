<?php

namespace App\Modules\Teams\Enums;

/**
 * What someone may do inside one team. Koordinator, Ketua, Kepala Bidang and
 * Admin have every ability; Pengurus get the ones the Ketua switches on;
 * Anggota get the ones of their approved custom role.
 */
enum TeamAbility: string
{
    case Members = 'members';
    case Roles = 'roles';
    case Schedule = 'schedule';
    case Leave = 'leave';
    case Swaps = 'swaps';
    case Attendance = 'attendance';
    case Warnings = 'warnings';
    case Kpi = 'kpi';
    case KpiWeights = 'kpi_weights';
    case Settings = 'settings';

    public function label(): string
    {
        return match ($this) {
            self::Members => 'Kelola anggota',
            self::Roles => 'Buat akses lanjutan',
            self::Schedule => 'Atur jadwal & posisi',
            self::Leave => 'Setujui izin',
            self::Swaps => 'Pantau tukar jadwal',
            self::Attendance => 'Lihat & koreksi kehadiran',
            self::Warnings => 'Beri teguran',
            self::Kpi => 'Lihat laporan KPI',
            self::KpiWeights => 'Atur bobot KPI',
            self::Settings => 'Pengaturan tim',
        };
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(fn (self $ability) => ['value' => $ability->value, 'label' => $ability->label()], self::cases());
    }

    /**
     * @param  iterable<mixed>  $values
     * @return list<self>
     */
    public static function fromList(iterable $values): array
    {
        $abilities = [];

        foreach ($values as $value) {
            $ability = self::tryFrom((string) $value);

            if ($ability !== null && ! in_array($ability, $abilities, true)) {
                $abilities[] = $ability;
            }
        }

        return $abilities;
    }

    /**
     * @param  list<self>  $abilities
     * @return list<string>
     */
    public static function values(array $abilities): array
    {
        return array_map(fn (self $ability) => $ability->value, $abilities);
    }
}
