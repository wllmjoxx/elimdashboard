<?php

namespace App\Modules\Schedules\Support;

use App\Modules\Schedules\Enums\AssignmentStatus;
use App\Modules\Schedules\Enums\LeaveStatus;
use App\Modules\Schedules\Models\Assignment;
use App\Modules\Schedules\Models\Leave;
use App\Modules\Schedules\Models\ScheduleEvent;
use Carbon\CarbonInterface;

/**
 * Warnings shown before someone is put on duty: already serving that day
 * (in any team) or on izin.
 */
class Conflicts
{
    /**
     * @return list<string>
     */
    public function for(int $userId, ScheduleEvent $event, ?int $ignoreAssignmentId = null): array
    {
        $tz = ScheduleSettings::timezone();
        $day = $event->starts_at->copy()->setTimezone($tz);
        [$from, $to] = [$day->copy()->startOfDay()->utc(), $day->copy()->endOfDay()->utc()];
        $warnings = [];

        $others = Assignment::query()
            ->with(['event.team', 'position'])
            ->where('user_id', $userId)
            ->where('status', AssignmentStatus::Assigned->value)
            ->when($ignoreAssignmentId !== null, fn ($query) => $query->whereKeyNot($ignoreAssignmentId))
            ->whereHas('event', fn ($query) => $query->whereBetween('starts_at', [$from, $to]))
            ->get();

        foreach ($others as $other) {
            $warnings[] = sprintf(
                'Sudah bertugas di hari yang sama: %s (%s), %s.',
                $other->position->name,
                $other->event->team->name,
                $other->event->local('starts_at')->format('H.i'),
            );
        }

        $leave = Leave::query()
            ->where('user_id', $userId)
            ->whereIn('status', [LeaveStatus::Approved->value, LeaveStatus::Pending->value])
            ->whereDate('starts_on', '<=', $day->toDateString())
            ->whereDate('ends_on', '>=', $day->toDateString())
            ->first();

        if ($leave !== null) {
            $warnings[] = $leave->status === LeaveStatus::Approved
                ? 'Sedang izin di tanggal ini.'
                : 'Mengajukan izin di tanggal ini (belum diputuskan).';
        }

        return $warnings;
    }

    public static function sameDay(CarbonInterface $a, CarbonInterface $b): bool
    {
        $tz = ScheduleSettings::timezone();

        return $a->copy()->setTimezone($tz)->isSameDay($b->copy()->setTimezone($tz));
    }
}
