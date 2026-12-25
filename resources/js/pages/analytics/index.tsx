import { Head, router, usePage, usePoll } from '@inertiajs/react';
import {
    ChartColumn,
    Laptop,
    Monitor,
    MapPin,
    Smartphone,
    Tablet,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { cn } from '@/lib/utils';
import { modelName, pageName, sourceName } from '@/modules/analytics/names';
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
    device: 'mobile' | 'tablet' | 'laptop' | 'desktop';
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
const devices = {
    mobile: { label: 'HP', icon: Smartphone },
    tablet: { label: 'Tablet', icon: Tablet },
    laptop: { label: 'Laptop', icon: Laptop },
    // The browser does not say which of the two.
    desktop: { label: 'Laptop/PC', icon: Monitor },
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

/** Who is on the website and app right now, and how visits develop. */
export default function AnalyticsIndex({
    period,
    channel,
    online,
    report,
    geoReady,
}: Props) {
    usePoll(10_000, {
        only: ['online', 'report'],
        headers: { 'X-Background': '1' },
    });
    const { navigation } = usePage().props;
    const { summary, previous } = report;
    const open = (periode: Period, kanal: Channel) =>
        router.get(
            index.url(),
            { periode, ...(kanal === 'all' ? {} : { kanal }) },
            { preserveScroll: true, preserveState: true, replace: true },
        );

    const versions = { title: 'Versi aplikasi', items: report.versions };
    const groups: { title: string; items: Item[] }[] = [
        {
            title: 'Lokasi',
            items: report.places.map((p) => ({
                label: place(p) ?? '-',
                detail:
                    p.country && p.country !== 'ID'
                        ? countries.of(p.country)
                        : undefined,
                count: p.count,
            })),
        },
        {
            title: 'Jenis perangkat',
            items: report.devices.map((d) => ({
                ...d,
                label:
                    devices[d.label as keyof typeof devices]?.label ?? d.label,
            })),
        },
        {
            title: 'Tipe HP',
            items: report.models.map((m) => ({
                ...m,
                label: modelName(m.label),
            })),
        },
        { title: 'Sistem', items: report.systems },
        ...(channel === 'app'
            ? [versions]
            : [
                  { title: 'Browser', items: report.browsers },
                  {
                      title: 'Datang dari',
                      items: report.sources.map((s) => ({
                          ...s,
                          label: sourceName(s.label),
                      })),
                  },
              ]),
        ...(channel === 'all'
            ? [
                  {
                      title: 'Website dan aplikasi',
                      items: report.channels.map((c) => ({
                          ...c,
                          label: c.label === 'app' ? 'Aplikasi' : 'Website',
                      })),
                  },
                  versions,
              ]
            : []),
    ].filter(({ items }) => items.length > 0);

    return (
        <>
            <Head title="Statistik Pengunjung" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={ChartColumn}
                    title="Statistik Pengunjung"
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
                                {number(online.length)} orang sedang online
                            </span>
                        }
                    />
                    {online.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="Belum ada pengunjung saat ini"
                        />
                    ) : (
                        <ul className="divide-y overflow-hidden panel p-0">
                            {online.map((visitor) => (
                                <VisitorRow
                                    key={visitor.id}
                                    of={visitor}
                                    page={pageName(
                                        visitor.page,
                                        visitor.title,
                                        navigation,
                                    )}
                                />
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
                        title="Grafik kunjungan"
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
                            label="Kunjungan lebih dari 10 detik"
                            value={`${summary.engaged}%`}
                            now={summary.engaged}
                            before={previous.engaged}
                            points
                        />
                    </div>
                    <TrafficChart key={period} bars={report.series} />
                </section>

                <section className="flex flex-col gap-4">
                    <SectionHeader title="Halaman yang diakses" />
                    <div className="panel p-4 sm:p-5">
                        <TopList
                            columns
                            items={report.pages.map((p) => ({
                                label: `${pageName(p.page, p.title, navigation)}${channel === 'all' && p.page.startsWith('app:') ? ' (aplikasi)' : ''}`,
                                detail: duration(p.seconds),
                                count: p.count,
                            }))}
                        />
                    </div>
                </section>

                <section className="flex flex-col gap-4">
                    <SectionHeader title="Detail pengguna" />
                    {/* One panel with lines between, so short and long lists line up. */}
                    <div className="overflow-hidden panel p-0">
                        <div className="-mr-px -mb-px grid sm:grid-cols-2 xl:grid-cols-3">
                            {groups.map(({ title, items }) => (
                                <div
                                    key={title}
                                    className="border-r border-b p-4 sm:p-5"
                                >
                                    <h3 className="mb-3 text-sm font-medium text-muted-foreground">
                                        {title}
                                    </h3>
                                    <TopList items={items} />
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <p className="text-sm text-muted-foreground">
                    Data kota: GeoNames dan{' '}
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

function VisitorRow({ of: visitor, page }: { of: Visitor; page: string }) {
    const model = visitor.model && modelName(visitor.model);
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
        visitor.channel === 'web' && `From: ${sourceName(visitor.source)}`,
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
                <p className="truncate text-sm">{page}</p>
                <p className="mt-1 text-sm sm:hidden">
                    {[model ?? label, place(visitor), duration(since)]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                    {facts.join(' · ')}
                </p>
            </div>
            <div className="hidden shrink-0 text-right text-sm sm:block">
                <p className="font-medium">{model ?? label}</p>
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
                    ? 'Belum ada data sebelumnya'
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

type Item = { label: string; detail?: string; count: number };

/** Names with their count; the bar behind each shows its share. */
function TopList({
    items,
    columns = false,
}: {
    items: Item[];
    /** Two columns side by side on a wide screen. */
    columns?: boolean;
}) {
    const most = Math.max(1, ...items.map((item) => item.count));

    if (items.length === 0) {
        return <p className="text-sm text-muted-foreground">Belum ada data.</p>;
    }

    return (
        <ol
            className={cn(
                'flex flex-col gap-1.5',
                columns && 'lg:block lg:columns-2 lg:gap-6',
            )}
        >
            {items.map((item, i) => (
                <li
                    key={i}
                    className={cn(
                        'relative flex h-9 items-center gap-3 overflow-hidden rounded-lg px-3 text-sm',
                        columns && 'lg:mb-1.5 lg:break-inside-avoid',
                    )}
                >
                    <span
                        aria-hidden
                        className="absolute inset-y-0 left-0 rounded-lg bg-primary/15"
                        style={{ width: `${(item.count / most) * 100}%` }}
                    />
                    <span
                        className="relative min-w-0 flex-1 truncate"
                        title={item.label}
                    >
                        {item.label}
                    </span>
                    {item.detail && (
                        <span className="relative shrink-0 text-muted-foreground tabular-nums">
                            {item.detail}
                        </span>
                    )}
                    <span className="relative min-w-8 shrink-0 text-right font-medium tabular-nums">
                        {number(item.count)}
                    </span>
                </li>
            ))}
        </ol>
    );
}
