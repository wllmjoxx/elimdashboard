import { Head, Link } from '@inertiajs/react';
import { ArrowRight, ChartColumn, Repeat2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { MonthSwitcher } from '@/modules/kpi/month-nav';
import type { Deduction, KpiSummary, MonthNav } from '@/modules/kpi/types';

type TeamCard = {
    id: number;
    name: string;
    summary: KpiSummary;
    attention: {
        name: string | null;
        score: number;
        deductions: Deduction[];
    }[];
    swaps: {
        id: number;
        from: string | null;
        to: string | null;
        duty: string | null;
        when: string | null;
    }[];
    pendingLeaves: number;
};

type Props = MonthNav & { teams: TeamCard[] };

/** Leaders' dashboard: KPI per team, who needs attention, swaps and izin. */
export default function LeaderDashboard({ teams, ...nav }: Props) {
    return (
        <>
            <Head title="Dasbor Pimpinan" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={ChartColumn}
                    title="Dasbor Pimpinan"
                    description="Laporan KPI hanya bahan pertimbangan. Keputusan tetap di tangan Ketua dan Koordinator."
                    actions={
                        <>
                            <MonthSwitcher base="/pelayanan/dasbor" nav={nav} />
                        </>
                    }
                />
                {teams.length === 0 && (
                    <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Anda belum memegang tim dengan akses laporan KPI.
                    </p>
                )}
                {teams.map((team) => (
                    <section
                        key={team.id}
                        className="flex flex-col gap-4 rounded-2xl border p-5"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-display text-2xl font-black tracking-tight">
                                {team.name}
                            </h2>
                            <Link
                                href={`/pelayanan/tim/${team.id}/kpi?bulan=${nav.month}`}
                                className="flex items-center gap-1 text-sm font-medium hover:underline"
                            >
                                Laporan lengkap{' '}
                                <ArrowRight className="size-4" />
                            </Link>
                        </div>
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                            <Stat
                                label="Rata-rata KPI"
                                value={team.summary.average ?? '–'}
                            />
                            <Stat
                                label="Perlu perhatian"
                                value={team.summary.attention}
                                highlight={team.summary.attention > 0}
                            />
                            <Stat label="Telat" value={team.summary.late} />
                            <Stat
                                label="Tidak hadir"
                                value={team.summary.absent}
                            />
                            <Stat
                                label="Izin menunggu"
                                value={team.pendingLeaves}
                                highlight={team.pendingLeaves > 0}
                            />
                        </div>
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div>
                                <h3 className="mb-2 font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                    Perlu perhatian
                                </h3>
                                {team.attention.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        Semua di atas batas.
                                    </p>
                                ) : (
                                    <ul className="divide-y rounded-xl border">
                                        {team.attention.map((row) => (
                                            <li
                                                key={row.name}
                                                className="flex items-start justify-between gap-3 px-3 py-2 text-sm"
                                            >
                                                <div>
                                                    <p className="font-medium">
                                                        {row.name}
                                                    </p>
                                                    <p className="text-muted-foreground">
                                                        {row.deductions
                                                            .map((d) => d.label)
                                                            .join(' · ')}
                                                    </p>
                                                </div>
                                                <span className="font-display text-xl font-black text-destructive tabular-nums">
                                                    {row.score}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                            <div>
                                <h3 className="mb-2 font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                    Switch Schedule 30 hari terakhir
                                </h3>
                                {team.swaps.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">
                                        Belum ada.
                                    </p>
                                ) : (
                                    <ul className="divide-y rounded-xl border">
                                        {team.swaps.map((swap) => (
                                            <li
                                                key={swap.id}
                                                className="flex items-start gap-2 px-3 py-2 text-sm"
                                            >
                                                <Repeat2 className="mt-0.5 size-4 shrink-0 text-flame-strong" />
                                                <div>
                                                    <p>
                                                        <strong>
                                                            {swap.to}
                                                        </strong>{' '}
                                                        menggantikan {swap.from}
                                                    </p>
                                                    <p className="text-muted-foreground">
                                                        {swap.duty} ·{' '}
                                                        {swap.when}
                                                    </p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    </section>
                ))}
            </div>
        </>
    );
}

LeaderDashboard.layout = {
    breadcrumbs: [
        { title: 'Beranda Pelayanan', href: '/pelayanan' },
        { title: 'Dasbor Pimpinan', href: '/pelayanan/dasbor' },
    ],
};

function Stat({
    label,
    value,
    highlight = false,
}: {
    label: string;
    value: number | string;
    highlight?: boolean;
}) {
    return (
        <div
            className={
                highlight
                    ? 'rounded-xl border border-flame/40 bg-flame/5 p-3'
                    : 'rounded-xl border p-3'
            }
        >
            <p className="font-condensed text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase">
                {label}
            </p>
            <p className="font-display text-3xl font-black tabular-nums">
                {value}
            </p>
        </div>
    );
}
