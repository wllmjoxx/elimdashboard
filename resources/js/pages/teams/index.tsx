import { Head, Link, router, useForm } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { selectClass } from '@/modules/teams/types';
import { show, store, update } from '@/routes/teams';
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
            <div className="flex flex-1 flex-col gap-8 p-4">
                <Heading
                    title="Tim Pelayan"
                    description="Kelola bidang dan tim, lalu tunjuk Kepala Bidang, Koordinator, dan Ketua Tim. Anggota tim diatur oleh pemimpinnya di halaman tim."
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                <section className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                            Bidang
                        </h2>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setDivision('new')}
                        >
                            <Plus />
                            Bidang baru
                        </Button>
                    </div>
                    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {divisionList.map((item) => (
                            <li
                                key={item.id}
                                className="flex items-start justify-between gap-3 rounded-xl border p-5"
                            >
                                <div>
                                    <p className="font-semibold">{item.name}</p>
                                    <p className="text-sm text-muted-foreground">
                                        Kepala Bidang:{' '}
                                        {item.head?.name ?? 'belum ditunjuk'}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {item.teams} tim
                                    </p>
                                </div>
                                <div className="flex">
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
                    </ul>
                </section>

                <section className="flex flex-col gap-4">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                            Tim
                        </h2>
                        <Button size="sm" onClick={() => setTeam('new')}>
                            <Plus />
                            Tim baru
                        </Button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-left">
                                <tr>
                                    <th className="px-4 py-3 font-medium">
                                        Tim
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Bidang
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Koordinator
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Ketua
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        Anggota
                                    </th>
                                    <th className="px-4 py-3" />
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {teams.map((row) => (
                                    <tr key={row.id}>
                                        <td className="px-4 py-3">
                                            <Link
                                                href={show.url(row.id)}
                                                className="font-medium hover:underline"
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
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.division ?? '-'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.coordinators.join(', ') || '-'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.leaders.join(', ') || '-'}
                                        </td>
                                        <td className="px-4 py-3">
                                            {row.members}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                aria-label="Ubah tim"
                                                onClick={() => setTeam(row)}
                                            >
                                                <Pencil />
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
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

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (division) {
            form.put(divisions.update.url(division.id), options);
        } else {
            form.post(divisions.store.url(), options);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <DialogHeader>
                        <DialogTitle>
                            {division ? `Ubah ${division.name}` : 'Bidang baru'}
                        </DialogTitle>
                        <DialogDescription>
                            Kepala Bidang memimpin semua tim di bidang ini dan
                            dapat menyetujui peran khusus.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="division-name">Nama bidang</Label>
                        <Input
                            id="division-name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="division-head">
                            Email Kepala Bidang
                        </Label>
                        <Input
                            id="division-head"
                            type="email"
                            value={form.data.head_email}
                            onChange={(e) =>
                                form.setData('head_email', e.target.value)
                            }
                        />
                        <InputError message={form.errors.head_email} />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            Simpan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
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

    const submit = (event: FormEvent) => {
        event.preventDefault();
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
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <DialogHeader>
                        <DialogTitle>
                            {team ? `Ubah ${team.name}` : 'Tim baru'}
                        </DialogTitle>
                        <DialogDescription>
                            {team
                                ? 'Ganti Koordinator dan Ketua di halaman tim.'
                                : 'Email yang belum terdaftar akan dikirimi undangan untuk mendaftar.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="team-name">Nama tim</Label>
                        <Input
                            id="team-name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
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
                                <InputError
                                    message={form.errors.coordinator_email}
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="team-leader">
                                    Email Ketua Tim
                                </Label>
                                <Input
                                    id="team-leader"
                                    type="email"
                                    value={form.data.leader_email}
                                    onChange={(e) =>
                                        form.setData(
                                            'leader_email',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError
                                    message={form.errors.leader_email}
                                />
                            </div>
                        </>
                    )}
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            Simpan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
