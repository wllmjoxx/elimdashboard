import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const WEEK = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const two = (n: number) => String(n).padStart(2, '0');

/** A date as "2027-01-30", in the browser's own time. */
export const dayKey = (d: Date) =>
    `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

const at = (key: string) => new Date(`${key}T00:00:00`);

const monthTitle = (d: Date, month: 'long' | 'short' = 'long') =>
    d.toLocaleDateString('id-ID', { month });

type View = 'days' | 'months' | 'years';

/**
 * The calendar of the website: weeks start on Monday, the title opens the
 * months and years (a birthday is three taps away). With `range` the first
 * tap starts and the second ends.
 */
export function Calendar({
    from,
    to,
    onChange,
    range = false,
    min,
    max,
    allowed,
    marks = [],
    autoFocus = false,
    birthday = false,
}: {
    from: string | null;
    to?: string | null;
    onChange: (from: string, to: string | null) => void;
    range?: boolean;
    min?: string;
    max?: string;
    /** Days that may be chosen besides `min` and `max`. */
    allowed?: (day: string) => boolean;
    /** Days with a dot, e.g. when someone serves. */
    marks?: string[];
    autoFocus?: boolean;
    /** Opens at the years, some thirty years back. */
    birthday?: boolean;
}) {
    const today = dayKey(new Date());
    const [start] = useState(() => {
        if (from) return from;
        if (birthday) return `${Number(today.slice(0, 4)) - 30}-01-01`;

        const first = min && min > today ? min : today;
        if (!allowed) return first;

        // Open where something can be chosen, not at a month that is full.
        const day = at(first);
        for (let i = 0; i < 366; i++) {
            if (allowed(dayKey(day))) return dayKey(day);
            day.setDate(day.getDate() + 1);
        }

        return first;
    });
    const [month, setMonth] = useState(() => {
        const d = at(max && start > max ? max : start);

        return new Date(d.getFullYear(), d.getMonth(), 1);
    });
    const [view, setView] = useState<View>(
        birthday && !from ? 'years' : 'days',
    );
    // The day the arrow keys are on; focus follows it.
    const [cursor, setCursor] = useState(start);
    const follow = useRef(autoFocus);
    const grid = useRef<HTMLDivElement>(null);
    const year = month.getFullYear();
    const firstYear = year - (year % 12);
    const last = to ?? from;

    useEffect(() => {
        if (follow.current && view === 'days') {
            follow.current = false;
            grid.current
                ?.querySelector<HTMLButtonElement>(`[data-day="${cursor}"]`)
                ?.focus();
        }
    }, [cursor, month, view]);

    const can = (day: string) =>
        (!min || day >= min) &&
        (!max || day <= max) &&
        (!allowed || allowed(day));

    const pick = (day: string) => {
        setCursor(day);

        if (!range || !from || to || day < from) {
            onChange(day, null);
        } else {
            onChange(from, day);
        }
    };

    const step = (by: number) =>
        setMonth(
            view === 'days'
                ? new Date(year, month.getMonth() + by, 1)
                : new Date(
                      year + by * (view === 'years' ? 12 : 1),
                      month.getMonth(),
                      1,
                  ),
        );

    const keys = (e: KeyboardEvent) => {
        const by = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -7,
            ArrowDown: 7,
        }[e.key];

        if (!by) {
            return;
        }

        e.preventDefault();
        const next = at(cursor);
        next.setDate(next.getDate() + by);
        follow.current = true;
        setCursor(dayKey(next));
        setMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    };

    const blanks = (month.getDay() + 6) % 7;
    const count = new Date(year, month.getMonth() + 1, 0).getDate();
    const days = Array.from(
        { length: count },
        (_, i) => `${year}-${two(month.getMonth() + 1)}-${two(i + 1)}`,
    );
    const reachable = days.includes(cursor) && can(cursor);
    const tabStop = reachable ? cursor : days.find(can);
    const arrow =
        'grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';
    const tile = (active: boolean) =>
        cn(
            'h-11 rounded-full text-sm transition-colors',
            active
                ? 'bg-primary font-semibold text-primary-foreground'
                : 'hover:bg-muted',
        );

    return (
        <div className="w-full select-none">
            <div className="mb-2 flex items-center justify-between">
                <button
                    type="button"
                    aria-label="Sebelumnya"
                    className={arrow}
                    onClick={() => step(-1)}
                >
                    <ChevronLeft className="size-4" />
                </button>
                <button
                    type="button"
                    aria-live="polite"
                    title="Pilih bulan dan tahun"
                    className="rounded-full px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-muted"
                    onClick={() =>
                        setView(
                            view === 'days'
                                ? 'months'
                                : view === 'months'
                                  ? 'years'
                                  : 'days',
                        )
                    }
                >
                    {view === 'days'
                        ? `${monthTitle(month)} ${year}`
                        : view === 'months'
                          ? year
                          : `${firstYear} – ${firstYear + 11}`}
                </button>
                <button
                    type="button"
                    aria-label="Berikutnya"
                    className={arrow}
                    onClick={() => step(1)}
                >
                    <ChevronRight className="size-4" />
                </button>
            </div>

            {view === 'days' && (
                <div ref={grid} className="grid grid-cols-7" onKeyDown={keys}>
                    {WEEK.map((name) => (
                        <span
                            key={name}
                            className="pb-1 text-center text-xs text-muted-foreground"
                        >
                            {name}
                        </span>
                    ))}
                    {Array.from({ length: blanks }, (_, i) => (
                        <span key={`blank-${i}`} />
                    ))}
                    {days.map((day) => {
                        const open = can(day);
                        const edge = day === from || day === last;
                        const inside =
                            !!from && !!last && day >= from && day <= last;
                        const band = inside && from !== last;

                        return (
                            <span
                                key={day}
                                className={cn(
                                    'my-0.5 grid h-10 place-items-center',
                                    band && 'bg-primary/15',
                                    band && day === from && 'rounded-l-full',
                                    band && day === last && 'rounded-r-full',
                                )}
                            >
                                <button
                                    type="button"
                                    data-day={day}
                                    disabled={!open}
                                    tabIndex={day === tabStop ? 0 : -1}
                                    aria-label={at(day).toLocaleDateString(
                                        'id-ID',
                                        { dateStyle: 'full' },
                                    )}
                                    aria-pressed={inside}
                                    onClick={() => pick(day)}
                                    className={cn(
                                        'relative grid size-10 place-items-center rounded-full text-sm tabular-nums transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                        edge
                                            ? 'bg-primary font-semibold text-primary-foreground'
                                            : open
                                              ? 'hover:bg-muted'
                                              : 'text-muted-foreground/45',
                                        !edge &&
                                            day === today &&
                                            'font-semibold ring-1 ring-primary/60 ring-inset',
                                    )}
                                >
                                    {Number(day.slice(8))}
                                    {marks.includes(day) && (
                                        <span
                                            className={cn(
                                                'absolute bottom-1 size-1 rounded-full',
                                                edge
                                                    ? 'bg-primary-foreground'
                                                    : 'bg-primary',
                                            )}
                                        />
                                    )}
                                </button>
                            </span>
                        );
                    })}
                </div>
            )}

            {view === 'months' && (
                <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => (
                        <button
                            key={i}
                            type="button"
                            className={tile(i === month.getMonth())}
                            onClick={() => {
                                setMonth(new Date(year, i, 1));
                                setView('days');
                            }}
                        >
                            {monthTitle(new Date(year, i, 1), 'short')}
                        </button>
                    ))}
                </div>
            )}

            {view === 'years' && (
                <div className="grid grid-cols-3 gap-1">
                    {Array.from({ length: 12 }, (_, i) => firstYear + i).map(
                        (one) => (
                            <button
                                key={one}
                                type="button"
                                className={tile(one === year)}
                                onClick={() => {
                                    setMonth(
                                        new Date(one, month.getMonth(), 1),
                                    );
                                    setView('months');
                                }}
                            >
                                {one}
                            </button>
                        ),
                    )}
                </div>
            )}
        </div>
    );
}
