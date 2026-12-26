<?php

namespace App\Modules\Schedules\Support;

use App\Modules\Teams\Models\Team;
use Carbon\CarbonInterface;

/**
 * A team's schedule settings, falling back to config defaults.
 */
class ScheduleSettings
{
    /** The month's schedule comes out on its first day. */
    /** "week" of a service held once, on its "date". */
    public const ONE_DATE = 6;

    public const FIRST = 'first';

    /** ...or in its first week, on the 7th at the latest. */
    public const FIRST_WEEK = 'first_week';

    /** ...or already in the month before, on publish_day. */
    public const PREVIOUS = 'previous';

    public const KEYS = [
        'publish_when',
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
        return [...collect(self::KEYS)->mapWithKeys(fn (string $key) => [$key => self::get($team, $key)])->all(), 'publish_when' => self::publishWhen($team)];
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
     * to 4th such day of the month, the last one (5), or one date (6).
     *
     * @param  array<string, mixed>  $service
     */
    public static function fallsOn(array $service, CarbonInterface $day): bool
    {
        if ((int) ($service['week'] ?? 0) === self::ONE_DATE) {
            return ($service['date'] ?? null) === $day->toDateString();
        }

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
     * Teams that chose a day in the month before, when that was the only
     * way, keep it.
     */
    public static function publishWhen(Team $team): string
    {
        return data_get($team->settings ?? [], 'schedules.publish_when')
            ?? (data_get($team->settings ?? [], 'schedules.publish_day') !== null ? self::PREVIOUS : (string) config('modules.schedules.defaults.publish_when'));
    }

    /**
     * When the schedule of $month comes out.
     */
    public static function publishDate(Team $team, CarbonInterface $month): CarbonInterface
    {
        $first = $month->copy()->startOfMonth();

        if (self::publishWhen($team) !== self::PREVIOUS) {
            return self::publishWhen($team) === self::FIRST_WEEK ? $first->setDay(7) : $first;
        }

        $previous = $first->subMonthNoOverflow();
        $day = min(max(1, (int) self::get($team, 'publish_day')), $previous->daysInMonth);

        return $previous->setDay($day)->startOfDay();
    }

    /**
     * Last day to send izin for $month without it counting as late: so many
     * days before the last day of the month before, or before the schedule
     * comes out when that is earlier.
     */
    public static function leaveDeadline(Team $team, CarbonInterface $month): CarbonInterface
    {
        $from = self::publishWhen($team) === self::PREVIOUS
            ? self::publishDate($team, $month)
            : $month->copy()->startOfMonth()->subDay();

        return $from->subDays((int) self::get($team, 'leave_deadline_days'))->endOfDay();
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
