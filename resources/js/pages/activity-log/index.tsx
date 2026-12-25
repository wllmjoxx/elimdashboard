import { Head, Link, router } from '@inertiajs/react';
import { History, LogIn, PencilLine, Search, ShieldAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { StatCard } from '@/components/stat-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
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

type Props = {
    kind: Kind | 'all';
    search: string;
    logs: {
        data: Log[];
        prev_page_url: string | null;
        next_page_url: string | null;
        current_page: number;
        last_page: number;
    };
    today: {
        logins: number;
        changes: number;
        failed: number;
        security: number;
    };
    suspects: { ip: string; total: number }[];
    retentionDays: number;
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

/** Entries of one page, grouped by day. */
function byDay(logs: Log[]): { day: string; items: Log[] }[] {
    const days: { day: string; items: Log[] }[] = [];

    for (const log of logs) {
        const day = dayFormat.format(new Date(log.at));
        const last = days[days.length - 1];

        if (last?.day === day) {
            last.items.push(log);
        } else {
            days.push({ day, items: [log] });
        }
    }

    return days;
}

function LogRow({ log }: { log: Log }) {
    const Icon = icons[log.kind];

    return (
        <li className="flex items-start gap-3 px-4 py-3 sm:px-5">
            <span
                className={cn(
                    'mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground',
                    log.kind === 'security' &&
                        'text-destructive dark:text-red-400',
                )}
            >
                <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-sm">
                    <span className="font-medium">
                        {log.user?.name ??
                            log.email ??
                            (log.kind === 'security'
                                ? 'Pengunjung tak dikenal'
                                : 'Akun terhapus')}
                    </span>
                    <span className="text-muted-foreground"> · </span>
                    {log.action}
                </p>
                {log.detail && (
                    <p className="mt-0.5 text-sm break-words text-muted-foreground">
                        {log.detail}
                    </p>
                )}
                <p className="mt-0.5 text-xs break-words text-muted-foreground">
                    {[log.device, log.ip && `IP ${log.ip}`]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </div>
            <time
                dateTime={log.at}
                className="shrink-0 text-sm text-muted-foreground tabular-nums"
            >
                {timeFormat.format(new Date(log.at))}
            </time>
        </li>
    );
}

export default function ActivityLogIndex({
    kind,
    search,
    logs,
    today,
    suspects,
    retentionDays,
}: Props) {
    const [query, setQuery] = useState(search);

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
                <PageHeader
                    icon={History}
                    title="Riwayat Aktivitas"
                    description={`Siapa masuk, siapa mengubah apa, dan percobaan serangan. Disimpan ${retentionDays} hari.`}
                />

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
                        label="Kejadian keamanan"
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

                {logs.data.length === 0 ? (
                    <EmptyState
                        icon={History}
                        title={
                            search
                                ? 'Tidak ada yang cocok'
                                : 'Belum ada aktivitas'
                        }
                        description={
                            search
                                ? 'Coba nama, email, atau IP lain.'
                                : 'Aktivitas baru muncul di sini.'
                        }
                    />
                ) : (
                    byDay(logs.data).map(({ day, items }) => (
                        <section key={day} className="grid gap-2">
                            <h2 className="text-sm font-medium text-muted-foreground">
                                {day}
                            </h2>
                            <ul className="divide-y overflow-hidden panel">
                                {items.map((log) => (
                                    <LogRow key={log.id} log={log} />
                                ))}
                            </ul>
                        </section>
                    ))
                )}

                {logs.last_page > 1 && (
                    <nav
                        aria-label="Halaman"
                        className="flex items-center justify-between gap-3"
                    >
                        <Button
                            variant="outline"
                            disabled={!logs.prev_page_url}
                            asChild={!!logs.prev_page_url}
                        >
                            {logs.prev_page_url ? (
                                <Link href={logs.prev_page_url}>
                                    Lebih baru
                                </Link>
                            ) : (
                                'Lebih baru'
                            )}
                        </Button>
                        <span className="text-sm text-muted-foreground tabular-nums">
                            {logs.current_page} dari {logs.last_page}
                        </span>
                        <Button
                            variant="outline"
                            disabled={!logs.next_page_url}
                            asChild={!!logs.next_page_url}
                        >
                            {logs.next_page_url ? (
                                <Link href={logs.next_page_url}>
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
