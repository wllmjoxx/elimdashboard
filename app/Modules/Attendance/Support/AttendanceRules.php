<?php

namespace App\Modules\Attendance\Support;

use App\Modules\Attendance\Models\Checkin;
use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\ScheduleEvent;
use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;

/**
 * When check-in is open and what a duty's attendance is.
 */
class AttendanceRules
{
    public const EXCUSED = 'excused';

    public const PRESENT = 'present';

    public const LATE = 'late';

    public const ABSENT = 'absent';

    public const OPEN = 'open';

    public const UPCOMING = 'upcoming';

    public static function opensAt(ScheduleEvent $event): CarbonInterface
    {
        return $event->arrive_by->copy()->subMinutes((int) config('modules.attendance.open_minutes_before'));
    }

    public static function closesAt(ScheduleEvent $event): CarbonInterface
    {
        return $event->starts_at->copy()->addMinutes((int) config('modules.attendance.close_minutes_after_start'));
    }

    public static function status(Assignment $assignment, ?Checkin $checkin, ?CarbonInterface $now = null): string
    {
        $now ??= now();
        $event = $assignment->event;

        return match (true) {
            $assignment->status === AssignmentStatus::Excused => self::EXCUSED,
            $checkin !== null => $checkin->late_minutes > 0 ? self::LATE : self::PRESENT,
            $now->lt(self::opensAt($event)) => self::UPCOMING,
            $now->lte(self::closesAt($event)) => self::OPEN,
            default => self::ABSENT,
        };
    }

    public static function label(string $status, ?Checkin $checkin = null): string
    {
        return match ($status) {
            self::EXCUSED => 'Izin',
            self::PRESENT => 'Hadir tepat waktu',
            self::LATE => "Hadir, telat {$checkin?->late_minutes} menit",
            self::ABSENT => 'Tidak hadir',
            self::OPEN => 'Absen dibuka',
            default => 'Belum dibuka',
        };
    }

    public static function setting(Team $team, string $key): mixed
    {
        return data_get($team->settings ?? [], "attendance.{$key}", config("modules.attendance.defaults.{$key}"));
    }
}
