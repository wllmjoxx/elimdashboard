import { Head, Link, router } from '@inertiajs/react';
import {
    ChevronDown,
    History,
    LogIn,
    PencilLine,
    Search,
    ShieldAlert,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { FormEvent } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { StatCard } from '@/components/stat-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { IpPanel } from '@/modules/guard/ip-panel';
import type { IpPanelProps } from '@/modules/guard/ip-panel';
import { index } from '@/routes/activity-log';

type Kind = 'login' | 'change' | 'security';

type Log = {
    id: number;
    at: string;
    kind: Kind;
    action: string;
    detail: string | null;
    user: { name: string; email: string } | null;
    email: string | null;
    ip: string | null;
    device: string | null;
};

type Day = {
    date: string;
    logins: number;
    changes: number;
    security: number;
};

type Props = {
    kind: Kind | 'all';
    search: string;
    days: {
        data: Day[];
        prev_page_url: string | null;
        next_page_url: string | null;
        current_page: number;
        last_page: number;
    };
    date: string | null;
    addresses: IpPanelProps | null;
    entries: Log[] | null;
    today: {
        logins: number;
        changes: number;
        failed: number;
        security: number;
    };
    suspects: { ip: string; total: number }[];
};

const icons: Record<Kind, LucideIcon> = {
    login: LogIn,
    change: PencilLine,
    security: ShieldAlert,
};

const dayFormat = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
});
const timeFormat = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
});

const longDay = (date: string) =>
    dayFormat.format(new Date(`${date}T12:00:00Z`));

type Group = { log: Log; logs: Log[] };

/** The same thing done again by the same person becomes one line, also from another address. */
function together(logs: Log[]): Group[] {
    const groups: Group[] = [];

    for (const log of logs) {
        const last = groups[groups.length - 1];

        if (
            last &&
            last.log.action === log.action &&
            last.log.user?.email === log.user?.email &&
            last.log.email === log.email
        ) {
            last.logs.push(log);
        } else {
            groups.push({ log, logs: [log] });
        }
    }

    return groups;
}

const time = (log: Log) => timeFormat.format(new Date(log.at));

/** Each different value on its own line, at most eight. */
function all(logs: Log[], of: (log: Log) => string | null): string {
    const values = [...new Set(logs.map(of).filter(Boolean))];

    return [
        ...values.slice(0, 8),
        ...(values.length > 8 ? [`+${values.length - 8} lainnya`] : []),
    ].join('\n');
}

const nameOf = (log: Log) =>
    log.user?.name ??
    log.email ??
    (log.kind === 'security' ? 'Pengunjung tak dikenal' : 'Akun terhapus');

/** One heading per person, so the name is not repeated on every line. */
function byPerson(logs: Log[]): { name: string; groups: Group[] }[] {
    const people: { name: string; groups: Group[] }[] = [];

    for (const group of together(logs)) {
        const name = nameOf(group.log);
        const last = people[people.length - 1];

        if (last?.name === name) {
            last.groups.push(group);
        } else {
            people.push({ name, groups: [group] });
        }
    }

    return people;
}

function GroupRow({ group: { log, logs } }: { group: Group }) {
    const [open, setOpen] = useState(false);
    const Icon = icons[log.kind];
    const details = all(logs, (item) => item.detail);
    const facts = [
        ['Rincian', details],
        [
            'Jam',
            logs.length > 1
                ? `${time(logs[logs.length - 1])} sampai ${time(log)}`
                : null,
        ],
        ['Akun', log.user?.email ?? log.email],
        ['Perangkat', all(logs, (item) => item.device)],
        ['IP', all(logs, (item) => item.ip)],
    ].filter(([, value]) => value);

    return (
        <li>
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="flex h-11 w-full items-center gap-3 px-4 text-left text-sm transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none"
            >
                <time
                    dateTime={log.at}
                    className="w-10 shrink-0 text-muted-foreground tabular-nums"
                >
                    {time(log)}
                </time>
                <Icon
                    aria-hidden
                    className={cn(
                        'size-4 shrink-0 text-muted-foreground',
                        log.kind === 'security' &&
                            'text-destructive dark:text-red-400',
                    )}
                />
                <span className="min-w-0 flex-1 truncate">{log.action}</span>
                {logs.length > 1 && (
                    <span className="shrink-0 rounded-full bg-foreground/[0.07] px-2 py-0.5 text-xs font-medium tabular-nums">
                        {logs.length}×
                    </span>
                )}
                <ChevronDown
                    aria-hidden
                    className={cn(
                        'size-4 shrink-0 text-muted-foreground/70 transition-transform',
                        open && 'rotate-180',
                    )}
                />
            </button>
            {open && (
                <dl className="grid grid-cols-[5rem_1fr] gap-x-3 gap-y-1.5 bg-foreground/[0.03] px-4 py-3 pl-[4.25rem] text-sm">
                    {facts.map(([name, value]) => (
                        <Fragment key={name}>
                            <dt className="text-muted-foreground">{name}</dt>
                            <dd className="min-w-0 break-words whitespace-pre-line">
                                {value}
                            </dd>
                        </Fragment>
                    ))}
                </dl>
            )}
        </li>
    );
}

/** Lines a day shows at first. */
const FIRST = 12;

/** What happened on a day, unfolded right under its date. */
function DayEntries({ entries }: { entries: Log[] | null }) {
    const [whole, setWhole] = useState(false);

    if (!entries) {
        return (
            <div className="grid h-24 place-items-center">
                <Spinner />
            </div>
        );
    }

    let left = whole ? Infinity : FIRST;
    const people = byPerson(entries);
    const total = people.reduce((sum, { groups }) => sum + groups.length, 0);
    const shown = people
        .map((person) => {
            const groups = person.groups.slice(0, Math.max(0, left));
            left -= groups.length;

            return { ...person, groups };
        })
        .filter(({ groups }) => groups.length > 0);

    return (
        <div className="fold-open flex flex-col gap-4 bg-foreground/[0.03] px-3 pt-3 pb-4 sm:px-5">
            {shown.map((person) => (
                <section key={person.groups[0].log.id} aria-label={person.name}>
                    <h3 className="truncate px-4 pb-1.5 text-xs font-medium text-muted-foreground">
                        {person.name}
                    </h3>
                    <ul className="divide-y divide-foreground/[0.07] overflow-hidden rounded-xl bg-card ring-1 ring-foreground/[0.06]">
                        {person.groups.map((group) => (
                            <GroupRow key={group.log.id} group={group} />
                        ))}
                    </ul>
                </section>
            ))}
            {!whole && total > FIRST && (
                <Button
                    variant="outline"
                    className="self-center"
                    onClick={() => setWhole(true)}
                >
                    Tampilkan {total - FIRST} lagi
                </Button>
            )}
        </div>
    );
}

export default function ActivityLogIndex({
    kind,
    search,
    days,
    date,
    entries,
    today,
    suspects,
    addresses,
}: Props) {
    const [query, setQuery] = useState(search);
    // The day picked shows at once; its entries follow from the server.
    const [day, setDay] = useState(date);

    const show = (next: string) => {
        setDay(next);
        router.reload({
            data: { tanggal: next },
            only: ['entries', 'date'],
        });
    };
    const hide = () => {
        setDay(null);
        router.reload({
            data: { tanggal: undefined },
            only: ['entries', 'date'],
        });
    };

    const open = (next: { kind?: string; q?: string }) => {
        const merged = { kind, q: query.trim(), ...next };

        router.get(
            index.url(),
            {
                ...(merged.kind !== 'all' && { kind: merged.kind }),
                ...(merged.q && { q: merged.q }),
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        open({});
    };

    return (
        <>
            <Head title="Riwayat Aktivitas" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader icon={History} title="Riwayat Aktivitas" />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard
                        label="Masuk"
                        value={today.logins}
                        note="24 jam terakhir"
                    />
                    <StatCard
                        label="Perubahan data"
                        value={today.changes}
                        note="24 jam terakhir"
                    />
                    <StatCard
                        label="Gagal masuk"
                        value={today.failed}
                        note="24 jam terakhir"
                    />
                    <StatCard
                        label="Percobaan serangan"
                        value={today.security}
                        note="24 jam terakhir"
                    />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <SegmentedTabs
                        tabs={[
                            { key: 'all', title: 'Semua' },
                            { key: 'login', title: 'Masuk' },
                            { key: 'change', title: 'Perubahan' },
                            { key: 'security', title: 'Keamanan' },
                        ]}
                        value={kind}
                        onChange={(key) => open({ kind: key })}
                    />
                    <form
                        onSubmit={submit}
                        role="search"
                        className="flex w-full gap-2 sm:w-auto"
                    >
                        <Input
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Nama, email, atau IP"
                            aria-label="Cari nama, email, atau IP"
                            className="sm:w-64"
                        />
                        <Button type="submit" variant="outline">
                            <Search />
                            Cari
                        </Button>
                    </form>
                </div>

                {kind === 'security' && addresses && <IpPanel {...addresses} />}

                {kind === 'security' && suspects.length > 0 && (
                    <div className="panel p-4 sm:p-5">
                        <p className="text-sm font-medium">
                            IP paling sering ditolak, 7 hari terakhir
                        </p>
                        <ul className="mt-2 divide-y">
                            {suspects.map((item) => (
                                <li key={item.ip}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setQuery(item.ip);
                                            open({ q: item.ip });
                                        }}
                                        className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm hover:underline"
                                    >
                                        <span className="break-all tabular-nums">
                                            {item.ip}
                                        </span>
                                        <span className="shrink-0 text-muted-foreground tabular-nums">
                                            {item.total} kali
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}

                {days.data.length === 0 ? (
                    <EmptyState
                        icon={History}
                        title={
                            search
                                ? 'Tidak ada yang cocok'
                                : 'Belum ada aktivitas'
                        }
                    />
                ) : (
                    <ul className="divide-y overflow-hidden panel p-0">
                        {days.data.map((item) => (
                            <li key={item.date}>
                                <button
                                    type="button"
                                    aria-expanded={day === item.date}
                                    onClick={() =>
                                        day === item.date
                                            ? hide()
                                            : show(item.date)
                                    }
                                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none sm:px-5"
                                >
                                    <span className="min-w-0 flex-1 sm:flex sm:items-center sm:justify-between sm:gap-4">
                                        <span className="block font-medium">
                                            {longDay(item.date)}
                                        </span>
                                        <span className="block text-sm text-muted-foreground tabular-nums">
                                            {[
                                                item.logins > 0 &&
                                                    `${item.logins} masuk`,
                                                item.changes > 0 &&
                                                    `${item.changes} perubahan`,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                            {item.security > 0 && (
                                                <span className="text-destructive dark:text-red-400">
                                                    {item.logins +
                                                        item.changes >
                                                        0 && ' · '}
                                                    {item.security} keamanan
                                                </span>
                                            )}
                                        </span>
                                    </span>
                                    <ChevronDown
                                        aria-hidden
                                        className={cn(
                                            'size-4 shrink-0 text-muted-foreground transition-transform duration-300',
                                            day === item.date && 'rotate-180',
                                        )}
                                    />
                                </button>
                                {day === item.date && (
                                    <DayEntries
                                        entries={day === date ? entries : null}
                                    />
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                {days.last_page > 1 && (
                    <nav
                        aria-label="Halaman"
                        className="flex items-center justify-between gap-3"
                    >
                        <Button
                            variant="outline"
                            disabled={!days.prev_page_url}
                            asChild={!!days.prev_page_url}
                        >
                            {days.prev_page_url ? (
                                <Link href={days.prev_page_url}>
                                    Lebih baru
                                </Link>
                            ) : (
                                'Lebih baru'
                            )}
                        </Button>
                        <span className="text-sm text-muted-foreground tabular-nums">
                            {days.current_page} dari {days.last_page}
                        </span>
                        <Button
                            variant="outline"
                            disabled={!days.next_page_url}
                            asChild={!!days.next_page_url}
                        >
                            {days.next_page_url ? (
                                <Link href={days.next_page_url}>
                                    Lebih lama
                                </Link>
                            ) : (
                                'Lebih lama'
                            )}
                        </Button>
                    </nav>
                )}
            </div>
        </>
    );
}

ActivityLogIndex.layout = {
    breadcrumbs: [{ title: 'Riwayat Aktivitas', href: '/admin/activity-log' }],
};
