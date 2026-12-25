import { Head, router, usePoll } from '@inertiajs/react';
import {
    ChartColumn,
    Laptop,
    MapPin,
    Smartphone,
    Tablet,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { cn } from '@/lib/utils';
import { index } from '@/routes/analytics';

type Period = 'today' | 'daily' | 'weekly' | 'monthly';

type Channel = 'all' | 'web' | 'app';

type Visitor = {
    id: number;
    channel: 'web' | 'app';
    version: string | null;
    /** Half starred out by the server, like the email. */
    name: string | null;
    email: string | null;
    page: string;
    title: string | null;
    views: number;
    startedAt: string;
    source: string;
    device: 'mobile' | 'tablet' | 'desktop';
    model: string | null;
    os: string;
    browser: string;
    screen: string | null;
    language: string | null;
    timezone: string | null;
    network: string | null;
    country: string | null;
    region: string | null;
    city: string | null;
};

type Summary = {
    visitors: number;
    visits: number;
    views: number;
    seconds: number;
    engaged: number;
    perVisit: number;
};

type Bar = {
    label: string;
    visitors: number;
    visits: number;
    views: number;
    future: boolean;
};
type Top = { label: string; count: number };

type Props = {
    period: Period;
    channel: Channel;
    online: Visitor[];
    report: {
        summary: Summary;
        previous: Summary;
        series: Bar[];
        pages: {
            page: string;
            title: string | null;
            count: number;
            seconds: number;
        }[];
        sources: Top[];
        places: {
            country: string | null;
            region: string | null;
            city: string | null;
            count: number;
        }[];
        devices: Top[];
        models: Top[];
        systems: Top[];
        browsers: Top[];
        versions: Top[];
        channels: Top[];
    };
    geoReady: boolean;
    nameDays: number;
};

const periods: { key: Period; title: string }[] = [
    { key: 'today', title: 'Hari ini' },
    { key: 'daily', title: 'Harian' },
    { key: 'weekly', title: 'Mingguan' },
    { key: 'monthly', title: 'Bulanan' },
];
const channels: { key: Channel; title: string }[] = [
    { key: 'all', title: 'Semua' },
    { key: 'web', title: 'Website' },
    { key: 'app', title: 'Aplikasi' },
];
/** App screens in words, by their place in the app. */
const screens: Record<string, string> = {
    '/': 'Beranda',
    '/renungan': 'Renungan',
    '/renungan/[slug]': 'Baca renungan',
    '/kegiatan': 'Kegiatan',
    '/kegiatan/[slug]': 'Detail kegiatan',
    '/pengumuman': 'Pengumuman',
    '/pengumuman/[slug]': 'Detail pengumuman',
    '/doa': 'Pokok doa',
    '/riwayat-doa': 'Riwayat doa',
    '/galeri': 'Galeri',
    '/galeri/[slug]': 'Album galeri',
    '/kesaksian': 'Kesaksian',
    '/halaman/[page]': 'Tentang dan kontak',
    '/masuk': 'Masuk',
    '/daftar': 'Daftar akun',
    '/akses': 'Pilih akses',
    '/pengaturan': 'Akun',
    '/profil': 'Profil saya',
    '/notifikasi': 'Atur notifikasi',
    '/pelayan': 'Beranda pelayanan',
    '/pelayan/jadwal': 'Jadwal saya',
    '/pelayan/absen': 'Absen',
    '/profil-pelayan': 'Profil pelayan',
    '/riwayat-pelayanan': 'Riwayat pelayanan',
    '/tim/[id]': 'Halaman tim',
    '/jadwal-tim/[id]': 'Jadwal tim',
    '/staf': 'Dasbor staf',
};
const spans: Record<Period, string> = {
    today: 'Hari ini, per jam',
    daily: '30 hari terakhir',
    weekly: '12 minggu terakhir',
    monthly: '12 bulan terakhir',
};
const devices = {
    mobile: { label: 'HP', icon: Smartphone },
    tablet: { label: 'Tablet', icon: Tablet },
    desktop: { label: 'Komputer', icon: Laptop },
} as const;

const number = (value: number) => value.toLocaleString('id-ID');
const countries = new Intl.DisplayNames(['id'], { type: 'region' });

function duration(seconds: number): string {
    if (seconds < 60) {
        return `${seconds} dtk`;
    }

    const minutes = Math.floor(seconds / 60);

    return minutes < 60
        ? `${minutes} mnt${seconds % 60 ? ` ${seconds % 60} dtk` : ''}`
        : `${Math.floor(minutes / 60)} jam ${minutes % 60} mnt`;
}

const place = (of: {
    country: string | null;
    region: string | null;
    city: string | null;
}) =>
    [of.city, of.region !== of.city ? of.region : null]
        .filter(Boolean)
        .join(', ') || (of.country ? countries.of(of.country) : null);

/** "/admin/members/{user}" and "app:/kegiatan" as words. */
function pageName(page: string, title: string | null): string {
    if (title) {
        return title;
    }

    if (!page.startsWith('app:')) {
        return page;
    }

    const path = page.slice(4).replace(/(.)\/(index)?$/, '$1') || '/';

    return (
        screens[path] ??
        // "/kelola/jadwal/[team]" as "Kelola jadwal".
        path
            .split('/')
            .filter((part) => part && !part.startsWith('['))
            .join(' ')
            .replaceAll('-', ' ')
            .replace(/^./, (first) => first.toUpperCase())
    );
}

/** Who is on the website and app right now, and how visits develop. */
export default function AnalyticsIndex({
    period,
    channel,
    online,
    report,
    geoReady,
    nameDays,
}: Props) {
    usePoll(10_000, {
        only: ['online'],
        headers: { 'X-Background': '1' },
    });
    const { summary, previous } = report;
    const open = (periode: Period, kanal: Channel) =>
        router.get(
            index.url(),
            { periode, ...(kanal === 'all' ? {} : { kanal }) },
            { preserveScroll: true, preserveState: true, replace: true },
        );

    return (
        <>
            <Head title="Statistik Pengunjung" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={ChartColumn}
                    title="Statistik Pengunjung"
                    description="Website dan aplikasi, tanpa cookie pelacak."
                    actions={
                        <SegmentedTabs
                            tabs={channels}
                            value={channel}
                            onChange={(next) => open(period, next)}
                        />
                    }
                />

                <section className="flex flex-col gap-3">
                    <SectionHeader
                        title={
                            <span className="inline-flex items-center gap-2">
                                <span className="relative flex size-2.5">
                                    {online.length > 0 && (
                                        <span className="bg-success absolute inline-flex size-full animate-ping rounded-full opacity-60" />
                                    )}
                                    <span
                                        className={cn(
                                            'relative inline-flex size-2.5 rounded-full',
                                            online.length > 0
                                                ? 'bg-[#34c759]'
                                                : 'bg-muted-foreground/40',
                                        )}
                                    />
                                </span>
                                {number(online.length)} orang sedang membuka
                            </span>
                        }
                        description="Diperbarui otomatis tiap 10 detik."
                    />
                    {online.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="Belum ada pengunjung saat ini"
                        />
                    ) : (
                        <ul className="divide-y overflow-hidden panel p-0">
                            {online.map((visitor) => (
                                <VisitorRow key={visitor.id} of={visitor} />
                            ))}
                        </ul>
                    )}
                    {!geoReady && (
                        <p className="text-sm text-muted-foreground">
                            Lokasi belum aktif. Jalankan{' '}
                            <code>php artisan analytics:update-geo</code> di
                            server.
                        </p>
                    )}
                </section>

                <section className="flex flex-col gap-4">
                    <SectionHeader
                        title="Lalu lintas"
                        description={spans[period]}
                        actions={
                            <SegmentedTabs
                                tabs={periods}
                                value={period}
                                onChange={(next) => open(next, channel)}
                            />
                        }
                    />
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                        <Figure
                            label="Pengunjung"
                            value={number(summary.visitors)}
                            now={summary.visitors}
                            before={previous.visitors}
                        />
                        <Figure
                            label="Kunjungan"
                            value={number(summary.visits)}
                            now={summary.visits}
                            before={previous.visits}
                        />
                        <Figure
                            label="Halaman dibuka"
                            value={number(summary.views)}
                            now={summary.views}
                            before={previous.views}
                            note={`${summary.perVisit.toLocaleString('id-ID')} per kunjungan`}
                        />
                        <Figure
                            label="Rata-rata durasi"
                            value={duration(summary.seconds)}
                            now={summary.seconds}
                            before={previous.seconds}
                        />
                        <Figure
                            label="Keterlibatan"
                            value={`${summary.engaged}%`}
                            now={summary.engaged}
                            before={previous.engaged}
                            points
                            note="Lebih dari 10 detik atau 2 halaman"
                        />
                    </div>
                    <TrafficChart key={period} bars={report.series} />
                </section>

                <div className="grid items-start gap-4 lg:grid-cols-2">
                    <TopList
                        title={
                            channel === 'app'
                                ? 'Layar terpopuler'
                                : 'Halaman terpopuler'
                        }
                        items={report.pages.map((p) => ({
                            label: pageName(p.page, p.title),
                            detail: duration(p.seconds),
                            count: p.count,
                        }))}
                    />
                    <div className="grid gap-4">
                        <TopList
                            title="Lokasi"
                            items={report.places.map((p) => ({
                                label: place(p) ?? '-',
                                detail:
                                    p.country && p.country !== 'ID'
                                        ? countries.of(p.country)
                                        : undefined,
                                count: p.count,
                            }))}
                        />
                        {channel !== 'app' && (
                            <TopList
                                title="Datang dari"
                                items={report.sources}
                            />
                        )}
                    </div>
                    <TopList
                        title="Jenis perangkat"
                        items={report.devices.map((d) => ({
                            ...d,
                            label:
                                devices[d.label as keyof typeof devices]
                                    ?.label ?? d.label,
                        }))}
                    />
                    <TopList title="Tipe HP" items={report.models} />
                    <TopList title="Sistem" items={report.systems} />
                    {channel === 'app' ? (
                        <TopList
                            title="Versi aplikasi"
                            items={report.versions}
                        />
                    ) : (
                        <TopList title="Browser" items={report.browsers} />
                    )}
                    {channel === 'all' && (
                        <>
                            <TopList
                                title="Website dan aplikasi"
                                items={report.channels.map((c) => ({
                                    ...c,
                                    label:
                                        c.label === 'app'
                                            ? 'Aplikasi'
                                            : 'Website',
                                }))}
                            />
                            <TopList
                                title="Versi aplikasi"
                                items={report.versions}
                            />
                        </>
                    )}
                </div>

                <p className="text-sm text-muted-foreground">
                    Lokasi adalah perkiraan kota dari jaringan internet, bukan
                    titik GPS. Alamat IP tidak disimpan, nama akun dilepas
                    setelah {nameDays} hari. Data kota:{' '}
                    <a
                        href="https://db-ip.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                    >
                        IP Geolocation by DB-IP
                    </a>
                    .
                </p>
            </div>
        </>
    );
}

AnalyticsIndex.layout = {
    breadcrumbs: [{ title: 'Statistik Pengunjung', href: index.url() }],
};

function VisitorRow({ of: visitor }: { of: Visitor }) {
    const { label, icon: Icon } = devices[visitor.device] ?? devices.desktop;
    const since = Math.max(
        0,
        Math.round((Date.now() - Date.parse(visitor.startedAt)) / 1000),
    );
    const facts = [
        visitor.channel === 'app'
            ? `Aplikasi${visitor.version ? ` ${visitor.version}` : ''}, ${visitor.os}`
            : `${visitor.browser}, ${visitor.os}`,
        visitor.screen && `Layar ${visitor.screen.replace('x', ' × ')}`,
        visitor.network &&
            (visitor.network === 'wifi'
                ? 'WiFi'
                : visitor.network === 'cellular'
                  ? 'Data seluler'
                  : visitor.network.toUpperCase()),
        visitor.language,
        visitor.timezone,
        visitor.channel === 'web' && `dari ${visitor.source}`,
    ].filter(Boolean);

    return (
        <li className="flex items-start gap-4 px-4 py-4 sm:px-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted">
                <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
                <p className="font-medium">
                    {visitor.name ?? 'Tamu'}
                    {visitor.email && (
                        <span className="ml-2 text-sm font-normal text-muted-foreground">
                            {visitor.email}
                        </span>
                    )}
                </p>
                <p className="truncate text-sm">
                    {pageName(visitor.page, visitor.title)}
                </p>
                <p className="mt-1 text-sm sm:hidden">
                    {[visitor.model ?? label, place(visitor), duration(since)]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {facts.join(' · ')}
                </p>
            </div>
            <div className="hidden shrink-0 text-right text-sm sm:block">
                <p className="font-medium">{visitor.model ?? label}</p>
                {place(visitor) && (
                    <p className="inline-flex items-center gap-1 text-muted-foreground">
                        <MapPin className="size-3.5" />
                        {place(visitor)}
                    </p>
                )}
                <p className="text-muted-foreground tabular-nums">
                    {duration(since)}, {visitor.views} halaman
                </p>
            </div>
        </li>
    );
}

function Figure({
    label,
    value,
    now,
    before,
    points = false,
    note,
}: {
    label: string;
    value: string;
    now: number;
    before: number;
    /** Already a percentage: say the difference in points. */
    points?: boolean;
    note?: string;
}) {
    const change = points
        ? now - before
        : before > 0
          ? Math.round(((now - before) / before) * 100)
          : null;

    return (
        <div className="panel p-4 last:max-lg:col-span-2 sm:p-5">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1.5 text-xl font-semibold tracking-tight whitespace-nowrap tabular-nums sm:text-2xl lg:text-xl xl:text-2xl">
                {value}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
                {change === null || (points && before === 0)
                    ? 'Belum ada pembanding'
                    : change === 0
                      ? 'Sama dengan sebelumnya'
                      : `${change > 0 ? 'Naik' : 'Turun'} ${Math.abs(change)}${points ? ' poin' : '%'}`}
            </p>
            {note && <p className="text-xs text-muted-foreground">{note}</p>}
        </div>
    );
}

const measures = [
    { key: 'visitors', title: 'Pengunjung' },
    { key: 'visits', title: 'Kunjungan' },
    { key: 'views', title: 'Halaman' },
] as const;

/** A round number at or above the tallest bar, with even steps below it. */
function ceiling(max: number): number {
    if (max <= 4) {
        return 4;
    }

    const unit = 10 ** Math.floor(Math.log10(max));

    return (
        [1, 2, 4, 5, 8, 10].map((n) => n * unit).find((n) => n >= max) ??
        10 * unit
    );
}

function TrafficChart({ bars }: { bars: Bar[] }) {
    const [measure, setMeasure] =
        useState<(typeof measures)[number]['key']>('visitors');
    const [at, setAt] = useState<number | null>(null);
    const [table, setTable] = useState(false);
    const top = ceiling(Math.max(...bars.map((bar) => bar[measure])));
    const every = Math.ceil(bars.length / 6);
    const picked = at === null ? null : bars[at];

    return (
        <div className="flex flex-col gap-4 panel p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <SegmentedTabs
                    className="bg-muted shadow-none"
                    tabs={[...measures]}
                    value={measure}
                    onChange={setMeasure}
                />
                <button
                    type="button"
                    className="text-sm font-medium text-primary"
                    onClick={() => setTable(!table)}
                >
                    {table ? 'Lihat grafik' : 'Lihat tabel'}
                </button>
            </div>

            {table ? (
                <div className="max-h-80 overflow-y-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b text-left text-muted-foreground">
                                <th className="py-2 font-medium">Waktu</th>
                                {measures.map((m) => (
                                    <th
                                        key={m.key}
                                        className="py-2 text-right font-medium"
                                    >
                                        {m.title}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {bars.map((bar, i) => (
                                <tr key={i}>
                                    <td className="py-2">{bar.label}</td>
                                    {measures.map((m) => (
                                        <td
                                            key={m.key}
                                            className="py-2 text-right tabular-nums"
                                        >
                                            {number(bar[m.key])}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="flex gap-3">
                    <div className="flex h-56 flex-col justify-between text-right text-xs text-muted-foreground tabular-nums">
                        {[1, 0.75, 0.5, 0.25, 0].map((part) => (
                            <span key={part} className="h-0 leading-0">
                                {number(top * part)}
                            </span>
                        ))}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div
                            className="relative h-56"
                            onMouseLeave={() => setAt(null)}
                        >
                            {[0, 25, 50, 75, 100].map((line) => (
                                <span
                                    key={line}
                                    aria-hidden
                                    className="absolute inset-x-0 border-t border-border/60"
                                    style={{ top: `${line}%` }}
                                />
                            ))}
                            <div className="absolute inset-0 flex">
                                {bars.map((bar, i) => (
                                    <button
                                        key={i}
                                        type="button"
                                        aria-label={`${bar.label}: ${number(bar[measure])}`}
                                        onMouseEnter={() => setAt(i)}
                                        onFocus={() => setAt(i)}
                                        onBlur={() => setAt(null)}
                                        onClick={() => setAt(i)}
                                        className="flex h-full flex-1 items-end justify-center px-px outline-none focus-visible:bg-muted"
                                    >
                                        <span
                                            className={cn(
                                                'w-full max-w-6 rounded-t-[4px] bg-primary transition-opacity',
                                                at !== null &&
                                                    at !== i &&
                                                    'opacity-40',
                                            )}
                                            style={{
                                                height: `${(bar[measure] / top) * 100}%`,
                                            }}
                                        />
                                    </button>
                                ))}
                            </div>
                            {picked && at !== null && (
                                <div
                                    role="status"
                                    className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-xl bg-popover p-3 text-sm shadow-lg"
                                    style={
                                        at < bars.length / 2
                                            ? {
                                                  left: `calc(${((at + 1) / bars.length) * 100}% + 6px)`,
                                              }
                                            : {
                                                  right: `calc(${((bars.length - at) / bars.length) * 100}% + 6px)`,
                                              }
                                    }
                                >
                                    <p className="font-medium">
                                        {picked.label}
                                    </p>
                                    {measures.map((m) => (
                                        <p
                                            key={m.key}
                                            className="flex justify-between gap-4 text-muted-foreground"
                                        >
                                            {m.title}
                                            <span className="text-foreground tabular-nums">
                                                {number(picked[m.key])}
                                            </span>
                                        </p>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="mt-2 flex text-xs text-muted-foreground">
                            {bars.map((bar, i) => (
                                <span
                                    key={i}
                                    className="relative h-4 flex-1 text-center"
                                >
                                    {(bars.length - 1 - i) % every === 0 && (
                                        <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
                                            {bar.label.replace(/^\S+, /, '')}
                                        </span>
                                    )}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function TopList({
    title,
    items,
}: {
    title: string;
    items: { label: ReactNode; detail?: string; count: number }[];
}) {
    const most = Math.max(1, ...items.map((item) => item.count));

    return (
        <section className="panel p-4 sm:p-5">
            <h2 className="font-medium">{title}</h2>
            {items.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                    Belum ada data.
                </p>
            ) : (
                <ol className="mt-3 flex flex-col gap-3">
                    {items.map((item, i) => (
                        <li key={i}>
                            <div className="flex items-baseline gap-3 text-sm">
                                <span className="min-w-0 flex-1 truncate">
                                    {item.label}
                                </span>
                                {item.detail && (
                                    <span className="shrink-0 text-muted-foreground tabular-nums">
                                        {item.detail}
                                    </span>
                                )}
                                <span className="w-12 shrink-0 text-right font-medium tabular-nums">
                                    {number(item.count)}
                                </span>
                            </div>
                            <span
                                aria-hidden
                                className="mt-1.5 block h-1.5 rounded-full bg-muted"
                            >
                                <span
                                    className="block h-full rounded-full bg-primary"
                                    style={{
                                        width: `${(item.count / most) * 100}%`,
                                    }}
                                />
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}
