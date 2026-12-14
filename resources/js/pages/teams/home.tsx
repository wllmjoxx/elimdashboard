import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    CalendarClock,
    ChartColumn,
    IdCard,
    MapPinCheck,
    UsersRound,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { TeamSummary } from '@/modules/teams/types';
import { profile, show } from '@/routes/teams';

type Props = {
    teams: TeamSummary[];
    pendingRoles: number;
    invited: number;
    flash: string | null;
};

/** Home of the Pelayanan portal: the person's teams and what waits for them. */
export default function ServiceHome({
    teams,
    pendingRoles,
    invited,
    flash,
}: Props) {
    const { auth } = usePage().props;
    const firstName = auth.user.name.split(' ')[0];

    return (
        <>
            <Head title="Beranda Pelayanan" />
            <div className="flex flex-1 flex-col gap-8 p-4">
                <section className="grain relative isolate overflow-hidden rounded-2xl bg-ember px-6 py-10 sm:px-10 sm:py-14">
                    <p className="font-condensed text-xs tracking-[0.3em] text-band-accent uppercase">
                        Pelayanan
                    </p>
                    <h1 className="mt-3 font-display text-4xl leading-[0.95] font-black tracking-tight [text-shadow:var(--band-glow)] sm:text-6xl">
                        Siap melayani, {firstName}!
                    </h1>
                    <p className="mt-4 max-w-2xl text-band-muted">
                        {pendingRoles > 0
                            ? `Ada ${pendingRoles} akses lanjutan yang menunggu persetujuan Anda.`
                            : 'Lihat tim Anda, jadwal tugas, dan absensi di sini.'}
                    </p>
                </section>

                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                <section className="flex flex-col gap-4">
                    <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                        Tim saya
                    </h2>
                    {teams.length === 0 ? (
                        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            Anda belum tercatat di tim mana pun.
                        </p>
                    ) : (
                        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {teams.map((team) => (
                                <li key={team.id}>
                                    <Link
                                        href={show.url(team.id)}
                                        className="group flex h-full flex-col gap-3 rounded-2xl border bg-card p-5 transition-colors hover:border-foreground/40"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <div>
                                                {team.division && (
                                                    <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                                        {team.division}
                                                    </p>
                                                )}
                                                <p className="font-display text-2xl font-black tracking-tight">
                                                    {team.name}
                                                </p>
                                            </div>
                                            <span className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground">
                                                <UsersRound className="size-4" />
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {team.position && (
                                                <Badge>{team.position}</Badge>
                                            )}
                                            <Badge variant="outline">
                                                {team.memberCount} orang
                                            </Badge>
                                            {team.pendingRoles > 0 && (
                                                <Badge className="bg-primary text-primary-foreground">
                                                    {team.pendingRoles} akses
                                                    menunggu
                                                </Badge>
                                            )}
                                        </div>
                                        <span className="mt-auto flex items-center gap-1 text-sm text-muted-foreground">
                                            Buka tim
                                            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                    {invited > 0 && (
                        <p className="text-sm text-muted-foreground">
                            {invited} orang sudah diundang dan menunggu akunnya
                            aktif.
                        </p>
                    )}
                </section>

                {teams.some((team) => team.abilities.includes('kpi')) && (
                    <Link
                        href="/pelayanan/dasbor"
                        className="flex items-center gap-3 rounded-2xl border border-flame/40 bg-flame/5 p-5 hover:border-flame"
                    >
                        <ChartColumn className="size-5 text-flame-strong" />
                        <span className="font-medium">
                            Dasbor Pimpinan: laporan KPI, tukar jadwal &amp;
                            izin
                        </span>
                        <ArrowRight className="ml-auto size-4" />
                    </Link>
                )}

                <section className="grid gap-4 md:grid-cols-3">
                    <Link
                        href={profile.url()}
                        className="flex items-center gap-3 rounded-2xl border p-5 hover:border-foreground/40"
                    >
                        <IdCard className="size-5 text-flame-strong" />
                        <span className="font-medium">Profil Pelayan</span>
                    </Link>
                    <Link
                        href="/pelayanan/jadwal"
                        className="flex items-center gap-3 rounded-2xl border p-5 hover:border-foreground/40"
                    >
                        <CalendarClock className="size-5 text-flame-strong" />
                        <span className="font-medium">
                            Jadwal saya, tukar jadwal &amp; izin
                        </span>
                    </Link>
                    <Link
                        href="/pelayanan/absen"
                        className="flex items-center gap-3 rounded-2xl border p-5 hover:border-foreground/40"
                    >
                        <MapPinCheck className="size-5 text-flame-strong" />
                        <span className="font-medium">
                            Absen &amp; siap bertugas
                        </span>
                    </Link>
                </section>
            </div>
        </>
    );
}

ServiceHome.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};
