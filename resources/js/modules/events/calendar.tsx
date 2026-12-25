import { Link } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Video } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { PublicEvent } from './types';

export type CalendarView = 'month' | 'week' | 'day';

const DAY = 86_400_000;
const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const two = (value: number) => String(value).padStart(2, '0');

// Event times are the church's own clock ("2026-12-12 07:00:00"), so days
// are compared as text and never shifted by the reader's time zone.
const keyOf = (date: Date) =>
    `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const firstDay = (event: PublicEvent) => event.startsAt.slice(0, 10);
const lastDay = (event: PublicEvent) =>
    (event.endsAt ?? event.startsAt).slice(0, 10);
const clock = (value: string) => value.slice(11, 16).replace(':', '.');

const addDays = (date: Date, days: number) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const monday = (date: Date) => addDays(date, -((date.getDay() + 6) % 7));

function on<T extends PublicEvent>(events: T[], key: string): T[] {
    return events
        .filter((event) => firstDay(event) <= key && lastDay(event) >= key)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Time to show on one day of an event that may last several. */
function timeOn(event: PublicEvent, key: string): string {
    const starts = firstDay(event) === key;
    const ends = event.endsAt !== null && lastDay(event) === key;

    if (starts && ends) {
        return `${clock(event.startsAt)}–${clock(event.endsAt!)}`;
    }

    if (starts) {
        return clock(event.startsAt);
    }

    return ends ? `s.d. ${clock(event.endsAt!)}` : 'Sepanjang hari';
}

function title(view: CalendarView, date: Date): string {
    const long = (value: Date, options: Intl.DateTimeFormatOptions) =>
        value.toLocaleDateString('id-ID', options);

    if (view === 'month') {
        return long(date, { month: 'long', year: 'numeric' });
    }

    if (view === 'day') {
        return long(date, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    }

    const from = monday(date);
    const to = addDays(from, 6);

    return `${long(from, { day: 'numeric', month: 'short' })} – ${long(to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** Events of a month, a week or a day. Tap a day to look closer. */
export function EventCalendar<T extends PublicEvent>({
    events,
    view,
    onView,
    href,
}: {
    events: T[];
    view: CalendarView;
    onView: (view: CalendarView) => void;
    href: (event: T) => string;
}) {
    const [date, setDate] = useState(() => new Date());
    const today = keyOf(new Date());

    const move = (step: 1 | -1) =>
        setDate(
            view === 'month'
                ? new Date(date.getFullYear(), date.getMonth() + step, 1)
                : addDays(date, step * (view === 'week' ? 7 : 1)),
        );
    const openDay = (day: Date) => {
        setDate(day);
        onView('day');
    };

    return (
        <div className="overflow-hidden panel">
            <div className="flex flex-wrap items-center gap-2 px-4 py-4 sm:px-5">
                <h2 className="mr-auto text-lg font-semibold tracking-tight">
                    {title(view, date)}
                </h2>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDate(new Date())}
                >
                    Hari ini
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Sebelumnya"
                    onClick={() => move(-1)}
                >
                    <ChevronLeft />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Berikutnya"
                    onClick={() => move(1)}
                >
                    <ChevronRight />
                </Button>
            </div>
            {view === 'month' && (
                <Month
                    date={date}
                    today={today}
                    events={events}
                    href={href}
                    onDay={openDay}
                />
            )}
            {view === 'week' && (
                <Week
                    date={date}
                    today={today}
                    events={events}
                    href={href}
                    onDay={openDay}
                />
            )}
            {view === 'day' && (
                <Day
                    dayKey={keyOf(date)}
                    events={on(events, keyOf(date))}
                    href={href}
                />
            )}
        </div>
    );
}

type ViewProps<T extends PublicEvent> = {
    date: Date;
    today: string;
    events: T[];
    href: (event: T) => string;
    onDay: (day: Date) => void;
};

function DayNumber({
    day,
    today,
    quiet,
    onDay,
}: {
    day: Date;
    today: string;
    quiet?: boolean;
    onDay: (day: Date) => void;
}) {
    return (
        <button
            type="button"
            onClick={() => onDay(day)}
            aria-label={`Buka ${day.toLocaleDateString('id-ID', { dateStyle: 'full' })}`}
            className={cn(
                'grid size-8 place-items-center rounded-full text-sm tabular-nums transition-colors hover:bg-muted',
                quiet && 'text-muted-foreground/60',
                keyOf(day) === today &&
                    'bg-primary font-semibold text-primary-foreground hover:bg-primary',
            )}
        >
            {day.getDate()}
        </button>
    );
}

function Month<T extends PublicEvent>({
    date,
    today,
    events,
    href,
    onDay,
}: ViewProps<T>) {
    const start = monday(new Date(date.getFullYear(), date.getMonth(), 1));
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    const weeks = Math.ceil(
        (Math.round((end.getTime() - start.getTime()) / DAY) + 1) / 7,
    );

    return (
        <div className="border-t">
            <div className="grid grid-cols-7 border-b">
                {weekdays.map((name) => (
                    <p
                        key={name}
                        className="py-2 text-center text-xs font-medium text-muted-foreground"
                    >
                        {name}
                    </p>
                ))}
            </div>
            {/* Lines between the days, without a double edge outside. */}
            <div className="grid grid-cols-7 gap-px bg-border">
                {Array.from({ length: weeks * 7 }, (_, index) => {
                    const day = addDays(start, index);
                    const key = keyOf(day);
                    const items = on(events, key);
                    const other = day.getMonth() !== date.getMonth();

                    return (
                        <div
                            key={key}
                            className={cn(
                                'flex min-h-16 flex-col gap-1 bg-card p-1 sm:min-h-28 sm:p-2',
                                other && 'bg-card/60',
                            )}
                        >
                            <DayNumber
                                day={day}
                                today={today}
                                quiet={other}
                                onDay={onDay}
                            />
                            {/* Phones: dots; the day itself lists them. */}
                            {items.length > 0 && (
                                <button
                                    type="button"
                                    tabIndex={-1}
                                    aria-hidden
                                    onClick={() => onDay(day)}
                                    className="flex justify-center gap-0.5 sm:hidden"
                                >
                                    {items.slice(0, 3).map((event) => (
                                        <span
                                            key={event.id}
                                            className="size-1.5 rounded-full bg-primary"
                                        />
                                    ))}
                                </button>
                            )}
                            <div className="hidden flex-col gap-1 sm:flex">
                                {items.slice(0, 3).map((event) => (
                                    <Link
                                        key={event.id}
                                        href={href(event)}
                                        title={`${event.title}, ${event.timeLabel}`}
                                        className={cn(
                                            'truncate rounded-md bg-primary/12 px-2 py-1 text-xs font-medium transition-colors hover:bg-primary/20',
                                            event.state === 'past' &&
                                                'bg-muted text-muted-foreground hover:bg-muted',
                                        )}
                                    >
                                        {firstDay(event) === key && (
                                            <span className="mr-1 text-muted-foreground tabular-nums">
                                                {clock(event.startsAt)}
                                            </span>
                                        )}
                                        {event.title}
                                    </Link>
                                ))}
                                {items.length > 3 && (
                                    <button
                                        type="button"
                                        onClick={() => onDay(day)}
                                        className="px-2 text-left text-xs text-muted-foreground hover:text-foreground"
                                    >
                                        {items.length - 3} lagi
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function Week<T extends PublicEvent>({
    date,
    today,
    events,
    href,
    onDay,
}: ViewProps<T>) {
    const start = monday(date);

    return (
        <div className="grid gap-px border-t bg-border lg:grid-cols-7">
            {weekdays.map((name, index) => {
                const day = addDays(start, index);
                const key = keyOf(day);
                const items = on(events, key);

                return (
                    <div
                        key={key}
                        className="flex gap-3 bg-card p-3 lg:min-h-72 lg:flex-col"
                    >
                        <div className="flex w-10 shrink-0 flex-col items-center gap-1 lg:w-full">
                            <p className="text-xs font-medium text-muted-foreground">
                                {name}
                            </p>
                            <DayNumber day={day} today={today} onDay={onDay} />
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 lg:justify-start">
                            {items.length === 0 && (
                                <p className="text-sm text-muted-foreground/60 lg:sr-only">
                                    Kosong
                                </p>
                            )}
                            {items.map((event) => (
                                <Link
                                    key={event.id}
                                    href={href(event)}
                                    className={cn(
                                        'rounded-lg bg-primary/12 p-2.5 transition-colors hover:bg-primary/20',
                                        event.state === 'past' &&
                                            'bg-muted text-muted-foreground hover:bg-muted',
                                    )}
                                >
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {timeOn(event, key)}
                                    </p>
                                    <p className="text-sm leading-snug font-medium break-words">
                                        {event.title}
                                    </p>
                                </Link>
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function Day<T extends PublicEvent>({
    dayKey,
    events,
    href,
}: {
    dayKey: string;
    events: T[];
    href: (event: T) => string;
}) {
    if (events.length === 0) {
        return (
            <div className="border-t p-4 sm:p-5">
                <EmptyState
                    icon={ChevronRight}
                    className="border-0 bg-muted py-10"
                    title="Tidak ada kegiatan"
                    description="Geser ke hari lain dengan tombol panah."
                />
            </div>
        );
    }

    return (
        <ul className="divide-y border-t">
            {events.map((event) => (
                <li key={event.id}>
                    <Link
                        href={href(event)}
                        className="flex items-start gap-4 px-4 py-4 transition-colors hover:bg-muted/60 sm:px-5"
                    >
                        <p className="w-28 shrink-0 pt-0.5 text-sm font-medium tabular-nums">
                            {timeOn(event, dayKey)}
                        </p>
                        <span
                            aria-hidden
                            className={cn(
                                'w-1 self-stretch rounded-full bg-primary',
                                event.state === 'past' && 'bg-border',
                            )}
                        />
                        <div className="min-w-0 flex-1">
                            <p className="font-medium">{event.title}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                                {event.platform && (
                                    <Video className="size-4 shrink-0" />
                                )}
                                {event.placeLabel ?? 'Tempat belum diisi'}
                            </p>
                        </div>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
