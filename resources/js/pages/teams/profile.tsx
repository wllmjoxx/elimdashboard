import { Head, Link } from '@inertiajs/react';
import { IdCard } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/modules/teams/types';
import { show } from '@/routes/teams';

type Servant = {
    name: string;
    email: string;
    phone: string | null;
    church: string | null;
    nickname: string | null;
    birthDate: string | null;
    gender: string | null;
    address: string | null;
    membership: string | null;
    baptized: boolean;
    servingSince: string | null;
    teams: {
        id: number;
        name: string;
        division: string | null;
        level: string;
        role: string | null;
        joinedAt: string | null;
        tenure: string | null;
    }[];
    headOf: string[];
};

function Row({ label, value }: { label: string; value: string | null }) {
    return (
        <div>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-medium whitespace-pre-line">{value || '-'}</dd>
        </div>
    );
}

/** The servant's own profile: personal data and how long they have served. */
export default function ServantProfile({ servant }: { servant: Servant }) {
    return (
        <>
            <Head title="Profil Pelayan" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={IdCard}
                    title={servant.name}
                    description={
                        servant.servingSince
                            ? `Melayani sejak ${formatDate(servant.servingSince)}`
                            : 'Profil pelayan'
                    }
                />

                <section className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border p-5">
                        <h2 className="mb-4 font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                            Tim pelayanan
                        </h2>
                        {servant.headOf.length > 0 && (
                            <p className="mb-4 text-sm">
                                Kepala Bidang:{' '}
                                <strong>{servant.headOf.join(', ')}</strong>
                            </p>
                        )}
                        <ul className="flex flex-col divide-y">
                            {servant.teams.map((team) => (
                                <li
                                    key={team.id}
                                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                                >
                                    <div>
                                        <Link
                                            href={show.url(team.id)}
                                            className="font-semibold hover:underline"
                                        >
                                            {team.name}
                                        </Link>
                                        <p className="text-sm text-muted-foreground">
                                            Bergabung{' '}
                                            {formatDate(team.joinedAt)}
                                            {team.tenure && ` · ${team.tenure}`}
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Badge>{team.level}</Badge>
                                        {team.role && (
                                            <Badge variant="outline">
                                                {team.role}
                                            </Badge>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="rounded-xl border p-5">
                        <h2 className="mb-4 font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                            Data pribadi
                        </h2>
                        <dl className="grid gap-4 sm:grid-cols-2">
                            <Row
                                label="Nama panggilan"
                                value={servant.nickname}
                            />
                            <Row label="Email" value={servant.email} />
                            <Row label="Nomor HP/WA" value={servant.phone} />
                            <Row label="Cabang" value={servant.church} />
                            <Row
                                label="Tanggal lahir"
                                value={
                                    servant.birthDate
                                        ? formatDate(servant.birthDate)
                                        : null
                                }
                            />
                            <Row label="Jenis kelamin" value={servant.gender} />
                            <Row
                                label="Status keanggotaan"
                                value={servant.membership}
                            />
                            <Row
                                label="Baptis"
                                value={
                                    servant.baptized
                                        ? 'Sudah dibaptis'
                                        : 'Belum'
                                }
                            />
                            <div className="sm:col-span-2">
                                <Row label="Alamat" value={servant.address} />
                            </div>
                        </dl>
                        <p className="mt-4 text-sm text-muted-foreground">
                            Ubah data pribadi lewat menu Profil Saya di akses
                            Jemaat.
                        </p>
                    </div>
                </section>
            </div>
        </>
    );
}

ServantProfile.layout = {
    breadcrumbs: [
        { title: 'Beranda Pelayanan', href: '/pelayanan' },
        { title: 'Profil Pelayan', href: '/pelayanan/profil' },
    ],
};
