import { cn } from '@/lib/utils';
import type {
    EventRow,
    Need,
    PersonStats,
    PositionRow,
    RosterData,
    Week,
} from '@/modules/schedules/types';

type CellAction = (event: EventRow, need: Need) => void;

const shortDate = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
    });

/** Times a person serves in the week of `week` (0 when none). */
function weekCount(people: PersonStats[], userId: number, week: string) {
    return people.find((p) => p.userId === userId)?.weeks[week] ?? 0;
}

/** Names in a cell; a name that serves twice or more that week is marked. */
function Names({
    need,
    week,
    people,
}: {
    need: Need;
    week: string;
    people: PersonStats[];
}) {
    const shown = need.people.filter((p) => p.status !== 'swapped');
    const missing =
        need.needed - shown.filter((p) => p.status === 'assigned').length;

    return (
        <div className="flex flex-col gap-0.5">
            {shown.map((person) => {
                const times = weekCount(people, person.userId, week);

                return (
                    <span
                        key={person.assignmentId}
                        className={cn(
                            'leading-snug',
                            person.status !== 'assigned' &&
                                'text-muted-foreground line-through',
                            times >= 2 &&
                                person.status === 'assigned' &&
                                'font-medium text-flame-strong',
                        )}
                        title={
                            times >= 2
                                ? `${person.name} bertugas ${times}× minggu ini`
                                : undefined
                        }
                    >
                        {person.name}
                        {times >= 2 && person.status === 'assigned' && (
                            <sup className="ml-0.5 text-[10px]">{times}×</sup>
                        )}
                    </span>
                );
            })}
            {missing > 0 && (
                <span className="text-xs text-muted-foreground">
                    {shown.length === 0 ? 'Belum diisi' : `kurang ${missing}`}
                </span>
            )}
        </div>
    );
}

/**
 * The month like the team's spreadsheet: one column per week, a block of
 * rows per regular service (Pagi, Sekolah Minggu, Sore…) with its posts.
 * Tapping a cell picks who serves.
 */
export function WeekGrid({
    roster,
    positions,
    serviceOrder,
    onCell,
}: {
    roster: RosterData;
    positions: PositionRow[];
    /** Names of the regular services, in their settings order. */
    serviceOrder: string[];
    onCell?: CellAction;
}) {
    const regular = roster.events.filter((event) => event.regular);
    const names = [
        ...serviceOrder.filter((name) =>
            regular.some((event) => event.name === name),
        ),
        ...new Set(
            regular
                .map((event) => event.name)
                .filter((name) => !serviceOrder.includes(name)),
        ),
    ];
    const order = new Map(positions.map((p, i) => [p.id, i]));

    if (names.length === 0) {
        return (
            <p className="panel p-5 text-sm text-muted-foreground">
                Belum ada ibadah rutin bulan ini. Ibadah lain ada di Komisi &
                acara.
            </p>
        );
    }

    return (
        <div className="overflow-x-auto panel p-0">
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                    <tr className="border-b bg-muted/40 text-left">
                        <th className="sticky left-0 z-10 w-48 bg-muted/40 px-4 py-3 font-medium">
                            {roster.label}
                        </th>
                        {roster.weeks.map((week) => (
                            <th
                                key={week.key}
                                className="px-3 py-3 font-medium"
                            >
                                <span className="block text-xs font-normal text-muted-foreground">
                                    {week.label}
                                </span>
                                {shortDate(week.sunday)}
                            </th>
                        ))}
                    </tr>
                </thead>
                {names.map((name) => {
                    const ofService = regular.filter((e) => e.name === name);
                    const rows = [
                        ...new Map(
                            ofService
                                .flatMap((e) => e.needs)
                                .map((n) => [n.positionId, n.position]),
                        ),
                    ].sort(
                        ([a], [b]) =>
                            (order.get(a) ?? 999) - (order.get(b) ?? 999),
                    );
                    const inWeek = (week: Week) =>
                        ofService.find((e) => e.week === week.key);
                    const time = ofService[0]?.startsAt;

                    return (
                        <tbody key={name} className="border-b last:border-0">
                            <tr className="bg-flame/8">
                                <th
                                    colSpan={roster.weeks.length + 1}
                                    className="px-4 py-2 text-left font-condensed text-xs tracking-[0.16em] uppercase"
                                >
                                    {name}
                                    {time && (
                                        <span className="ml-2 font-sans tracking-normal text-muted-foreground normal-case">
                                            {time}
                                        </span>
                                    )}
                                </th>
                            </tr>
                            <tr className="border-t text-muted-foreground">
                                <td className="sticky left-0 z-10 bg-card px-4 py-2">
                                    Latihan / tiba
                                </td>
                                {roster.weeks.map((week) => {
                                    const event = inWeek(week);

                                    return (
                                        <td
                                            key={week.key}
                                            className="px-3 py-2"
                                        >
                                            {event
                                                ? (event.rehearsalAt ??
                                                  `Tiba ${event.arriveBy}`)
                                                : ''}
                                        </td>
                                    );
                                })}
                            </tr>
                            {rows.map(([positionId, position]) => (
                                <tr key={positionId} className="border-t">
                                    <td className="sticky left-0 z-10 bg-card px-4 py-2 font-medium">
                                        {position}
                                    </td>
                                    {roster.weeks.map((week) => {
                                        const event = inWeek(week);
                                        const need = event?.needs.find(
                                            (n) => n.positionId === positionId,
                                        );

                                        if (!event || !need) {
                                            return (
                                                <td
                                                    key={week.key}
                                                    className="px-3 py-2 text-muted-foreground/50"
                                                >
                                                    {event ? '—' : ''}
                                                </td>
                                            );
                                        }

                                        return (
                                            <td
                                                key={week.key}
                                                className="p-0 align-top"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={!onCell}
                                                    onClick={() =>
                                                        onCell?.(event, need)
                                                    }
                                                    className="block size-full min-h-10 px-3 py-2 text-left transition enabled:hover:bg-muted/60"
                                                    aria-label={`${position}, ${event.dateLabel}`}
                                                >
                                                    <Names
                                                        need={need}
                                                        week={week.key}
                                                        people={roster.people}
                                                    />
                                                </button>
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    );
                })}
            </table>
        </div>
    );
}

/** Komisi and other non-regular services, like the sheet's right column. */
export function KomisiPanel({
    roster,
    onOpen,
}: {
    roster: RosterData;
    onOpen?: (event: EventRow) => void;
}) {
    const others = roster.events.filter((event) => !event.regular);

    return (
        <section className="panel p-0">
            <h2 className="border-b px-4 py-3 font-medium">
                Komisi & acara {roster.label}
            </h2>
            {others.length === 0 ? (
                <p className="px-4 py-4 text-sm text-muted-foreground">
                    Tidak ada jadwal komisi bulan ini.
                </p>
            ) : (
                <ul className="divide-y">
                    {others.map((event) => {
                        const names = event.needs
                            .flatMap((n) => n.people)
                            .filter((p) => p.status === 'assigned')
                            .map((p) => p.name);

                        return (
                            <li key={event.id}>
                                <button
                                    type="button"
                                    disabled={!onOpen}
                                    onClick={() => onOpen?.(event)}
                                    className="flex w-full flex-col gap-0.5 px-4 py-3 text-left text-sm enabled:hover:bg-muted/50"
                                >
                                    <span className="font-medium">
                                        {event.name}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {shortDate(event.date)} ·{' '}
                                        {event.weekday} {event.startsAt}
                                    </span>
                                    <span>
                                        {names.length > 0
                                            ? names.join(', ')
                                            : 'Belum diisi'}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

/**
 * Counters for the schedule makers: how many times each person serves in
 * the month (the main number), split per regular service and komisi, the
 * weeks they serve (a week with two or more is marked) and their top three
 * positions of the last months (positions held only once left out).
 */
export function PeopleStats({ roster }: { roster: RosterData }) {
    const groups = [
        ...new Set(roster.people.flatMap((p) => Object.keys(p.services))),
    ];

    if (roster.people.length === 0) {
        return null;
    }

    return (
        <section className="overflow-x-auto panel p-0">
            <div className="border-b px-4 py-3">
                <h2 className="font-medium">
                    Jumlah jadwal per orang · {roster.label}
                </h2>
                <p className="text-xs text-muted-foreground">
                    Total = berapa kali bertugas sebulan. Minggu bertanda
                    oranye: 2× atau lebih di minggu itu. Posisi tersering dari 6
                    bulan terakhir.
                </p>
            </div>
            <table className="w-full min-w-[1000px] text-sm">
                <thead>
                    <tr className="border-b text-left text-xs text-muted-foreground">
                        <th className="px-4 py-2 font-medium">Nama</th>
                        <th className="px-3 py-2 text-center font-medium">
                            Total sebulan
                        </th>
                        {groups.map((group) => (
                            <th
                                key={group}
                                className="px-2 py-2 text-center font-medium"
                            >
                                {group}
                            </th>
                        ))}
                        <th className="px-3 py-2 font-medium">Per minggu</th>
                        {[1, 2, 3].map((rank) => (
                            <th
                                key={rank}
                                className="w-36 px-3 py-2 font-medium"
                            >
                                Posisi tersering #{rank}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {roster.people.map((person) => (
                        <tr key={person.userId}>
                            <td className="px-4 py-2 font-medium whitespace-nowrap">
                                {person.name}
                            </td>
                            <td className="px-3 py-2 text-center">
                                <span className="inline-flex min-w-9 justify-center rounded-full bg-flame/12 px-2.5 py-0.5 text-base font-semibold text-flame-strong tabular-nums">
                                    {person.total}×
                                </span>
                            </td>
                            {groups.map((group) => (
                                <td
                                    key={group}
                                    className="px-2 py-2 text-center tabular-nums"
                                >
                                    {person.services[group] ?? 0}
                                </td>
                            ))}
                            <td className="px-3 py-2">
                                <div className="flex gap-1">
                                    {roster.weeks.map((week) => {
                                        const times =
                                            person.weeks[week.key] ?? 0;

                                        return (
                                            <span
                                                key={week.key}
                                                title={`${week.label} (${shortDate(week.sunday)}): ${times}×`}
                                                className={cn(
                                                    'flex size-6 items-center justify-center rounded-md text-[11px] tabular-nums',
                                                    times === 0 &&
                                                        'bg-muted/50 text-muted-foreground/50',
                                                    times === 1 &&
                                                        'bg-muted text-foreground',
                                                    times >= 2 &&
                                                        'bg-flame text-white',
                                                )}
                                            >
                                                {times}
                                            </span>
                                        );
                                    })}
                                </div>
                            </td>
                            {[0, 1, 2].map((index) => {
                                const top = person.topPositions[index];

                                return (
                                    <td
                                        key={index}
                                        className="w-36 px-3 py-2 whitespace-nowrap"
                                    >
                                        {top ? (
                                            <span className="flex items-baseline justify-between gap-2">
                                                <span className="truncate">
                                                    {top.position}
                                                </span>
                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                    {top.count}×
                                                </span>
                                            </span>
                                        ) : (
                                            <span className="text-muted-foreground/50">
                                                —
                                            </span>
                                        )}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </section>
    );
}

/**
 * Special services side by side (Natal, Tutup Tahun…): a column per
 * service with its posts, then notes, rehearsals, place and songs.
 */
export function EventGrid({
    roster,
    events,
    positions,
    onCell,
    onEdit,
}: {
    roster: RosterData;
    events: EventRow[];
    positions: PositionRow[];
    onCell?: CellAction;
    onEdit?: (event: EventRow) => void;
}) {
    const order = new Map(positions.map((p, i) => [p.id, i]));
    const rows = [
        ...new Map(
            events
                .flatMap((e) => e.needs)
                .map((n) => [n.positionId, n.position]),
        ),
    ].sort(([a], [b]) => (order.get(a) ?? 999) - (order.get(b) ?? 999));
    const details: [string, (event: EventRow) => string | null][] = [
        ['Catatan', (e) => e.notes],
        [
            'Jadwal latihan',
            (e) =>
                e.rehearsalNotes ??
                (e.rehearsalAt ? `Latihan ${e.rehearsalAt}` : null),
        ],
        ['Tempat ibadah', (e) => e.venue],
        ['Daftar lagu', (e) => e.songs],
    ];

    if (events.length === 0) {
        return (
            <p className="panel p-5 text-sm text-muted-foreground">
                Belum ada acara khusus bulan ini. Tambahkan lewat Tambah ibadah,
                lalu isi tempat, jadwal latihan dan daftar lagunya.
            </p>
        );
    }

    return (
        <div className="overflow-x-auto panel p-0">
            <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                    <tr className="border-b bg-muted/40 text-left align-bottom">
                        <th className="sticky left-0 z-10 w-48 bg-muted/40 px-4 py-3 font-medium">
                            {roster.label}
                        </th>
                        {events.map((event) => (
                            <th
                                key={event.id}
                                className="px-3 py-3 font-medium"
                            >
                                <button
                                    type="button"
                                    disabled={!onEdit}
                                    onClick={() => onEdit?.(event)}
                                    className="text-left enabled:hover:underline"
                                >
                                    {event.name}
                                </button>
                                <span className="block text-xs font-normal text-muted-foreground">
                                    {event.weekday}, {shortDate(event.date)} ·{' '}
                                    {event.startsAt}
                                </span>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map(([positionId, position]) => (
                        <tr key={positionId} className="border-t">
                            <td className="sticky left-0 z-10 bg-card px-4 py-2 font-medium">
                                {position}
                            </td>
                            {events.map((event) => {
                                const need = event.needs.find(
                                    (n) => n.positionId === positionId,
                                );

                                return need ? (
                                    <td
                                        key={event.id}
                                        className="p-0 align-top"
                                    >
                                        <button
                                            type="button"
                                            disabled={!onCell}
                                            onClick={() =>
                                                onCell?.(event, need)
                                            }
                                            className="block size-full min-h-10 px-3 py-2 text-left transition enabled:hover:bg-muted/60"
                                            aria-label={`${position}, ${event.name}`}
                                        >
                                            <Names
                                                need={need}
                                                week={event.week}
                                                people={roster.people}
                                            />
                                        </button>
                                    </td>
                                ) : (
                                    <td
                                        key={event.id}
                                        className="px-3 py-2 text-muted-foreground/50"
                                    >
                                        —
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                    {details.map(([label, value]) => (
                        <tr key={label} className="border-t bg-muted/20">
                            <td className="sticky left-0 z-10 bg-card px-4 py-2 font-medium">
                                {label}
                            </td>
                            {events.map((event) => (
                                <td
                                    key={event.id}
                                    className="px-3 py-2 align-top whitespace-pre-line text-muted-foreground"
                                >
                                    {value(event) ?? '—'}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
