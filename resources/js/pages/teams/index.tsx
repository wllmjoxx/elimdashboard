import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ChevronRight,
    Layers,
    Pencil,
    Plus,
    Trash2,
    Users,
    UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { selectClass } from '@/modules/teams/types';
import { show, store, update } from '@/routes/teams';
import { cn } from '@/lib/utils';
import * as divisions from '@/routes/teams/divisions';

type Division = {
    id: number;
    name: string;
    head: { name: string; email: string } | null;
    teams: number;
};

type TeamRow = {
    id: number;
    name: string;
    description: string | null;
    divisionId: number | null;
    division: string | null;
    isActive: boolean;
    members: number;
    coordinators: string[];
    leaders: string[];
};

type Props = {
    divisions: Division[];
    teams: TeamRow[];
    flash: string | null;
};

/** Superadmin/Admin: bidang, teams and who leads them. */
export default function TeamsIndex({
    divisions: divisionList,
    teams,
    flash,
}: Props) {
    const [division, setDivision] = useState<Division | 'new' | null>(null);
    const [team, setTeam] = useState<TeamRow | 'new' | null>(null);
    // The bidang whose teams are listed below ('none' = no bidang).
    const [picked, setPicked] = useState<number | 'none' | null>(null);
    const loose = teams.filter((row) => !row.divisionId);
    const chosen =
        picked === 'none' ||
        (picked !== null && divisionList.some((d) => d.id === picked))
            ? picked
            : (divisionList[0]?.id ?? 'none');
    const current = divisionList.find((d) => d.id === chosen) ?? null;
    const shown = teams.filter((row) =>
        current ? row.divisionId === current.id : !row.divisionId,
    );

    const removeDivision = (item: Division) => {
        if (
            window.confirm(
                `Hapus bidang ${item.name}? Timnya tetap ada tanpa bidang.`,
            )
        ) {
            router.delete(divisions.destroy.url(item.id), {
                preserveScroll: true,
            });
        }
    };

    return (
        <>
            <Head title="Tim Pelayan" />
            <div className="flex flex-1 flex-col gap-8 p-6">
                <PageHeader
                    icon={UsersRound}
                    title="Tim Pelayan"
                    description="Bidang, tim, dan pemimpinnya."
                    actions={
                        <>
                            <Button
                                variant="outline"
                                onClick={() => setDivision('new')}
                            >
                                <Plus />
                                Bidang baru
                            </Button>
                            <Button onClick={() => setTeam('new')}>
                                <Plus />
                                Tim baru
                            </Button>
                        </>
                    }
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                <section className="flex flex-col gap-4">
                    <SectionHeader title="Bidang" />
                    {divisionList.length === 0 && (
                        <EmptyState
                            icon={Layers}
                            title="Belum ada bidang"
                            action={
                                <Button
                                    variant="outline"
                                    onClick={() => setDivision('new')}
                                >
                                    <Plus />
                                    Bidang baru
                                </Button>
                            }
                        />
                    )}
                    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {divisionList.map((item) => (
                            <li
                                key={item.id}
                                className={cn(
                                    'relative flex items-start justify-between gap-3 panel p-5 transition-shadow',
                                    item.id === chosen && 'ring-2 ring-primary',
                                )}
                            >
                                <button
                                    type="button"
                                    aria-pressed={item.id === chosen}
                                    onClick={() => setPicked(item.id)}
                                    className="text-left after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
                                >
                                    <p className="font-semibold">{item.name}</p>
                                    <p className="text-sm text-muted-foreground">
                                        Kepala Bidang:{' '}
                                        {item.head?.name ?? 'belum ditunjuk'}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {item.teams} tim
                                    </p>
                                </button>
                                <div className="relative z-10 flex">
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Ubah bidang"
                                        onClick={() => setDivision(item)}
                                    >
                                        <Pencil />
                                    </Button>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Hapus bidang"
                                        onClick={() => removeDivision(item)}
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            </li>
                        ))}
                        {loose.length > 0 && (
                            <li
                                className={cn(
                                    'relative panel p-5',
                                    chosen === 'none' && 'ring-2 ring-primary',
                                )}
                            >
                                <button
                                    type="button"
                                    aria-pressed={chosen === 'none'}
                                    onClick={() => setPicked('none')}
                                    className="text-left after:absolute after:inset-0 after:rounded-[inherit] after:content-['']"
                                >
                                    <p className="font-semibold">
                                        Tanpa bidang
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {loose.length} tim
                                    </p>
                                </button>
                            </li>
                        )}
                    </ul>
                </section>

                <section className="flex flex-col gap-4">
                    <SectionHeader
                        title={
                            current
                                ? `Tim di ${current.name}`
                                : 'Tim tanpa bidang'
                        }
                    />
                    {shown.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title={
                                current
                                    ? `Belum ada tim di ${current.name}`
                                    : 'Belum ada tim'
                            }
                            action={
                                <Button onClick={() => setTeam('new')}>
                                    <Plus />
                                    Tim baru
                                </Button>
                            }
                        />
                    ) : (
                        <div className="overflow-x-auto panel p-0">
                            <table className="w-full text-sm">
                                <thead className="border-b text-left text-xs text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Tim
                                        </th>
                                        <th className="hidden px-4 py-3 font-medium sm:table-cell">
                                            Koordinator
                                        </th>
                                        <th className="hidden px-4 py-3 font-medium sm:table-cell">
                                            Ketua
                                        </th>
                                        <th className="hidden px-4 py-3 font-medium sm:table-cell">
                                            Anggota
                                        </th>
                                        <th className="px-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {shown.map((row) => (
                                        <tr key={row.id}>
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={show.url(row.id)}
                                                    className="font-medium underline-offset-4 hover:text-primary hover:underline"
                                                >
                                                    {row.name}
                                                </Link>
                                                {!row.isActive && (
                                                    <Badge
                                                        variant="outline"
                                                        className="ml-2"
                                                    >
                                                        Nonaktif
                                                    </Badge>
                                                )}
                                                <p className="mt-0.5 text-xs text-muted-foreground sm:hidden">
                                                    {row.members} orang
                                                    {row.leaders.length
                                                        ? ` · Ketua: ${row.leaders.join(', ')}`
                                                        : ''}
                                                </p>
                                            </td>
                                            <td className="hidden px-4 py-3 sm:table-cell">
                                                {row.coordinators.join(', ') ||
                                                    '-'}
                                            </td>
                                            <td className="hidden px-4 py-3 sm:table-cell">
                                                {row.leaders.join(', ') || '-'}
                                            </td>
                                            <td className="hidden px-4 py-3 sm:table-cell">
                                                {row.members}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={show.url(
                                                                row.id,
                                                            )}
                                                        >
                                                            Buka
                                                            <ChevronRight />
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        aria-label="Ubah tim"
                                                        onClick={() =>
                                                            setTeam(row)
                                                        }
                                                    >
                                                        <Pencil />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>

            {division && (
                <DivisionDialog
                    division={division === 'new' ? null : division}
                    onClose={() => setDivision(null)}
                />
            )}
            {team && (
                <TeamDialog
                    team={team === 'new' ? null : team}
                    divisions={divisionList}
                    onClose={() => setTeam(null)}
                />
            )}
        </>
    );
}

TeamsIndex.layout = {
    breadcrumbs: [{ title: 'Tim Pelayan', href: '/admin/tim' }],
};

function DivisionDialog({
    division,
    onClose,
}: {
    division: Division | null;
    onClose: () => void;
}) {
    const form = useForm({
        name: division?.name ?? '',
        head_email: division?.head?.email ?? '',
    });

    const submit = () => {
        const options = { preserveScroll: true, onSuccess: onClose };

        if (division) {
            form.put(divisions.update.url(division.id), options);
        } else {
            form.post(divisions.store.url(), options);
        }
    };

    return (
        <FormDialog
            onClose={onClose}
            title={division ? `Ubah ${division.name}` : 'Bidang baru'}
            description="Kepala Bidang memimpin semua tim di bidang ini."
            onSubmit={submit}
            processing={form.processing}
        >
            <div className="grid gap-2">
                <Label htmlFor="division-name">Nama bidang</Label>
                <Input
                    id="division-name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="division-head">Email Kepala Bidang</Label>
                <Input
                    id="division-head"
                    type="email"
                    value={form.data.head_email}
                    onChange={(e) => form.setData('head_email', e.target.value)}
                />
                <InputError message={form.errors.head_email} />
            </div>
        </FormDialog>
    );
}

function TeamDialog({
    team,
    divisions: divisionList,
    onClose,
}: {
    team: TeamRow | null;
    divisions: Division[];
    onClose: () => void;
}) {
    const form = useForm({
        name: team?.name ?? '',
        description: team?.description ?? '',
        division_id: team?.divisionId ? String(team.divisionId) : '',
        is_active: team?.isActive ?? true,
        coordinator_email: '',
        leader_email: '',
    });

    const submit = () => {
        form.transform((data) => ({
            ...data,
            division_id: data.division_id || null,
        }));
        const options = { preserveScroll: true, onSuccess: onClose };

        if (team) {
            form.put(update.url(team.id), options);
        } else {
            form.post(store.url(), options);
        }
    };

    return (
        <FormDialog
            onClose={onClose}
            title={team ? `Ubah ${team.name}` : 'Tim baru'}
            description={
                team
                    ? 'Ganti Koordinator dan Ketua di halaman tim.'
                    : 'Email yang belum terdaftar akan dikirimi undangan untuk mendaftar.'
            }
            onSubmit={submit}
            processing={form.processing}
        >
            <div className="grid gap-2">
                <Label htmlFor="team-name">Nama tim</Label>
                <Input
                    id="team-name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="team-division">Bidang</Label>
                <select
                    id="team-division"
                    className={selectClass}
                    value={form.data.division_id}
                    onChange={(e) =>
                        form.setData('division_id', e.target.value)
                    }
                >
                    <option value="">Tanpa bidang</option>
                    {divisionList.map((item) => (
                        <option key={item.id} value={item.id}>
                            {item.name}
                        </option>
                    ))}
                </select>
            </div>
            <div className="grid gap-2">
                <Label htmlFor="team-description">Keterangan</Label>
                <Input
                    id="team-description"
                    value={form.data.description}
                    onChange={(e) =>
                        form.setData('description', e.target.value)
                    }
                />
            </div>
            {team ? (
                <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                        checked={form.data.is_active}
                        onCheckedChange={(checked) =>
                            form.setData('is_active', checked === true)
                        }
                    />
                    Tim aktif
                </label>
            ) : (
                <>
                    <div className="grid gap-2">
                        <Label htmlFor="team-coordinator">
                            Email Koordinator
                        </Label>
                        <Input
                            id="team-coordinator"
                            type="email"
                            value={form.data.coordinator_email}
                            onChange={(e) =>
                                form.setData(
                                    'coordinator_email',
                                    e.target.value,
                                )
                            }
                        />
                        <InputError message={form.errors.coordinator_email} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="team-leader">Email Ketua Tim</Label>
                        <Input
                            id="team-leader"
                            type="email"
                            value={form.data.leader_email}
                            onChange={(e) =>
                                form.setData('leader_email', e.target.value)
                            }
                        />
                        <InputError message={form.errors.leader_email} />
                    </div>
                </>
            )}
        </FormDialog>
    );
}
