<?php

namespace App\Modules\Schedules\Support;

use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;

/**
 * A team's schedule settings, falling back to config defaults.
 */
class ScheduleSettings
{
    public const KEYS = [
        'publish_day',
        'leave_deadline_days',
        'sudden_leave_hours',
        'arrive_minutes_before_service',
        'arrive_minutes_before_rehearsal',
        'services',
    ];

    public static function get(Team $team, string $key): mixed
    {
        return data_get($team->settings ?? [], "schedules.{$key}", config("modules.schedules.defaults.{$key}"));
    }

    /**
     * @return array<string, mixed>
     */
    public static function all(Team $team): array
    {
        return collect(self::KEYS)->mapWithKeys(fn (string $key) => [$key => self::get($team, $key)])->all();
    }

    /**
     * Every regular service has its posts filled in: the first step, which
     * the Excel template and the month's services are made from.
     */
    public static function postsReady(Team $team): bool
    {
        $services = (array) self::get($team, 'services');

        return $services !== [] && collect($services)->every(fn ($service) => array_sum(array_map('intval', (array) ($service['positions'] ?? []))) > 0);
    }

    /**
     * Does a regular service fall on this day? "week" limits it to the 1st
     * to 4th such day of the month, or the last one (5).
     *
     * @param  array<string, mixed>  $service
     */
    public static function fallsOn(array $service, CarbonInterface $day): bool
    {
        if ((int) ($service['weekday'] ?? -1) !== $day->dayOfWeek) {
            return false;
        }

        return match ($week = (int) ($service['week'] ?? 0)) {
            0 => true,
            5 => $day->day + 7 > $day->daysInMonth,
            default => (int) ceil($day->day / 7) === $week,
        };
    }

    /**
     * @param  array<string, mixed>  $values
     */
    public static function save(Team $team, array $values): void
    {
        $settings = $team->settings ?? [];
        $settings['schedules'] = [...($settings['schedules'] ?? []), ...array_intersect_key($values, array_flip(self::KEYS))];
        $team->settings = $settings;
        $team->save();
    }

    public static function timezone(): string
    {
        return (string) config('modules.schedules.timezone');
    }

    /**
     * When the schedule of $month comes out: publish_day of the month before.
     */
    public static function publishDate(Team $team, CarbonInterface $month): CarbonInterface
    {
        $previous = $month->copy()->startOfMonth()->subMonthNoOverflow();
        $day = min(max(1, (int) self::get($team, 'publish_day')), $previous->daysInMonth);

        return $previous->setDay($day)->startOfDay();
    }

    /**
     * Last day to send izin for $month without it counting as late.
     */
    public static function leaveDeadline(Team $team, CarbonInterface $month): CarbonInterface
    {
        return self::publishDate($team, $month)->subDays((int) self::get($team, 'leave_deadline_days'))->endOfDay();
    }

    /**
     * Default "harus tiba" time: before rehearsal when there is one,
     * otherwise before the service.
     */
    public static function arriveBy(Team $team, CarbonInterface $startsAt, ?CarbonInterface $rehearsalAt): CarbonInterface
    {
        return $rehearsalAt !== null
            ? $rehearsalAt->copy()->subMinutes((int) self::get($team, 'arrive_minutes_before_rehearsal'))
            : $startsAt->copy()->subMinutes((int) self::get($team, 'arrive_minutes_before_service'));
    }
}
