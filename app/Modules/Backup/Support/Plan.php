<?php

namespace App\Modules\Backup\Support;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** How often copies are made by themselves, chosen in Pengaturan. */
class Plan
{
    /** Hours between copies; each fits a whole number of times in a day. */
    public const CHOICES = [3, 6, 12, 24];

    /** Past the hour, away from the tasks of midnight. */
    public const MINUTE = 10;

    public static function every(): int
    {
        $hours = (int) rescue(fn () => DB::table('backup_settings')->value('every_hours'), 6, false);

        return in_array($hours, self::CHOICES, true) ? $hours : 6;
    }

    public static function choose(int $hours): void
    {
        DB::table('backup_settings')->updateOrInsert(['id' => 1], ['every_hours' => $hours, 'updated_at' => now()]);
    }

    /** Whether this hour in Jakarta is one of them (00.10, 06.10 ...). */
    public static function isNow(): bool
    {
        return now('Asia/Jakarta')->hour % self::every() === 0;
    }

    public static function next(): CarbonImmutable
    {
        $next = CarbonImmutable::now('Asia/Jakarta')->setTime(0, self::MINUTE);

        while ($next->isPast()) {
            $next = $next->addHours(self::every());
        }

        return $next;
    }
}
