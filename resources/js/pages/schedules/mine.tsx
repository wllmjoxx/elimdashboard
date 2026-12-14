import { Head, router, useForm } from '@inertiajs/react';
import { Repeat } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import type { LeaveRow } from '@/modules/schedules/types';
import { dateLabel } from '@/modules/schedules/types';

type Duty = {
    assignmentId: number;
    teamId: number;
    team: string;
    event: string;
    dateLabel: string;
    startsAt: string;
    arriveBy: string;
    rehearsalAt: string | null;
    position: string;
    status: 'assigned' | 'excused';
    statusLabel: string;
    viaSwap: boolean;
    canSwap: boolean;
};

type SwapRow = {
    id: number;
    from: string | null;
    to: string | null;
    duty: string | null;
    exchange: string | null;
    message: string | null;
    status: string;
    statusLabel: string;
    warnings: string[];
};

type TeamOption = {
    id: number;
    name: string;
    members: { userId: number; name: string }[];
    duties: { assignmentId: number; userId: number; label: string }[];
    leaveDeadline: string;
};

type Props = {
    duties: Duty[];
    incoming: SwapRow[];
    outgoing: SwapRow[];
    leaves: LeaveRow[];
    teams: TeamOption[];
    flash: string | null;
};

const selectClass =
    'h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm';

/** A servant's own duties, tukar jadwal and izin. */
export default function MySchedule({
    duties,
    incoming,
    outgoing,
    leaves,
    teams,
    flash,
}: Props) {
    const [swapping, setSwapping] = useState<Duty | null>(null);
    const answer = (swap: SwapRow, decision: 'accept' | 'decline') =>
        router.post(
            `/pelayanan/jadwal/tukar/${swap.id}/jawab`,
            { decision },
            { preserveScroll: true },
        );

    return (
        <>
            <Head title="Jadwal Saya" />
            <div className="flex flex-1 flex-col gap-8 p-4">
                <Heading
                    title="Jadwal Saya"
                    description="Tugas yang sudah terbit, tukar jadwal, dan izin."
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {incoming.length > 0 && (
                    <section className="flex flex-col gap-3">
                        <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                            Permintaan tukar untuk Anda
                        </h2>
                        {incoming.map((swap) => (
                            <div
                                key={swap.id}
                                className="flex flex-col gap-2 rounded-xl border border-flame/40 bg-flame/5 p-4"
                            >
                                <p>
                                    <strong>{swap.from}</strong> meminta Anda
                                    menggantikan: {swap.duty}
                                </p>
                                {swap.exchange && (
                                    <p className="text-sm">
                                        Sebagai gantinya ia mengambil tugas
                                        Anda: {swap.exchange}
                                    </p>
                                )}
                                {swap.message && (
                                    <p className="text-sm text-muted-foreground">
                                        "{swap.message}"
                                    </p>
                                )}
                                {swap.warnings.map((w) => (
                                    <p
                                        key={w}
                                        className="text-sm text-amber-600"
                                    >
                                        ⚠ {w}
                                    </p>
                                ))}
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        onClick={() => answer(swap, 'accept')}
                                    >
                                        Terima
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => answer(swap, 'decline')}
                                    >
                                        Tolak
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </section>
                )}

                <section className="flex flex-col gap-3">
                    <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                        Tugas mendatang
                    </h2>
                    {duties.length === 0 && (
                        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                            Belum ada tugas yang terbit.
                        </p>
                    )}
                    <ul className="grid gap-3 md:grid-cols-2">
                        {duties.map((duty) => (
                            <li
                                key={duty.assignmentId}
                                className="flex flex-col gap-2 rounded-xl border p-4"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                            {duty.dateLabel}
                                        </p>
                                        <p className="font-display text-xl font-black tracking-tight">
                                            {duty.position}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {duty.team} · {duty.event}{' '}
                                            {duty.startsAt}
                                            {duty.rehearsalAt &&
                                                ` · latihan ${duty.rehearsalAt}`}
                                        </p>
                                    </div>
                                    <Badge
                                        variant={
                                            duty.status === 'assigned'
                                                ? 'secondary'
                                                : 'outline'
                                        }
                                    >
                                        {duty.statusLabel}
                                    </Badge>
                                </div>
                                <p className="text-sm">
                                    Harus tiba <strong>{duty.arriveBy}</strong>
                                </p>
                                {duty.canSwap && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="self-start"
                                        onClick={() => setSwapping(duty)}
                                    >
                                        <Repeat />
                                        Tukar jadwal
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>

                <div className="grid gap-6 lg:grid-cols-2">
                    <LeaveForm teams={teams} />
                    <section className="flex flex-col gap-3 rounded-xl border p-5">
                        <h2 className="font-semibold">
                            Riwayat izin &amp; tukar
                        </h2>
                        {leaves.map((leave) => (
                            <div
                                key={`l${leave.id}`}
                                className="flex items-start justify-between gap-2 text-sm"
                            >
                                <div>
                                    <p className="font-medium">
                                        Izin {leave.range} · {leave.team}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {leave.statusLabel}
                                        {leave.isSudden
                                            ? ' · mendadak'
                                            : leave.isLate
                                              ? ' · terlambat'
                                              : ''}
                                        {leave.reviewNote &&
                                            ` · ${leave.reviewNote}`}
                                    </p>
                                </div>
                                {leave.status === 'pending' && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                            router.post(
                                                `/pelayanan/jadwal/izin/${leave.id}/batal`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        Batal
                                    </Button>
                                )}
                            </div>
                        ))}
                        {outgoing.map((swap) => (
                            <div
                                key={`s${swap.id}`}
                                className="flex items-start justify-between gap-2 text-sm"
                            >
                                <div>
                                    <p className="font-medium">
                                        Tukar dengan {swap.to}
                                    </p>
                                    <p className="text-muted-foreground">
                                        {swap.duty} · {swap.statusLabel}
                                    </p>
                                </div>
                                {swap.status === 'pending' && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() =>
                                            router.post(
                                                `/pelayanan/jadwal/tukar/${swap.id}/batal`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        Batal
                                    </Button>
                                )}
                            </div>
                        ))}
                        {leaves.length + outgoing.length === 0 && (
                            <p className="text-sm text-muted-foreground">
                                Belum ada.
                            </p>
                        )}
                    </section>
                </div>
            </div>

            {swapping && (
                <SwapDialog
                    duty={swapping}
                    team={teams.find((t) => t.id === swapping.teamId)}
                    onClose={() => setSwapping(null)}
                />
            )}
        </>
    );
}

MySchedule.layout = {
    breadcrumbs: [
        { title: 'Beranda Pelayanan', href: '/pelayanan' },
        { title: 'Jadwal Saya', href: '/pelayanan/jadwal' },
    ],
};

function SwapDialog({
    duty,
    team,
    onClose,
}: {
    duty: Duty;
    team?: TeamOption;
    onClose: () => void;
}) {
    const form = useForm({
        assignment_id: duty.assignmentId,
        target_user_id: '',
        target_assignment_id: '',
        message: '',
        confirm: false,
    });
    const theirDuties =
        team?.duties.filter(
            (d) => String(d.userId) === form.data.target_user_id,
        ) ?? [];

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            target_assignment_id: data.target_assignment_id || null,
        }));
        form.post('/pelayanan/jadwal/tukar', {
            preserveScroll: true,
            onSuccess: onClose,
        });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <DialogHeader>
                        <DialogTitle>Tukar jadwal</DialogTitle>
                        <DialogDescription>
                            {duty.position} · {duty.event} {duty.dateLabel}.
                            Rekan boleh dari posisi lain. Ketua dan Koordinator
                            diberi tahu setelah rekan menerima.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="swap-target">Rekan pengganti</Label>
                        <select
                            id="swap-target"
                            className={selectClass}
                            value={form.data.target_user_id}
                            onChange={(e) => {
                                form.setData((data) => ({
                                    ...data,
                                    target_user_id: e.target.value,
                                    target_assignment_id: '',
                                    confirm: false,
                                }));
                            }}
                        >
                            <option value="">Pilih rekan</option>
                            {team?.members.map((m) => (
                                <option key={m.userId} value={m.userId}>
                                    {m.name}
                                </option>
                            ))}
                        </select>
                        <InputError message={form.errors.target_user_id} />
                    </div>
                    {theirDuties.length > 0 && (
                        <div className="grid gap-2">
                            <Label htmlFor="swap-exchange">
                                Ambil salah satu tugasnya (opsional)
                            </Label>
                            <select
                                id="swap-exchange"
                                className={selectClass}
                                value={form.data.target_assignment_id}
                                onChange={(e) =>
                                    form.setData(
                                        'target_assignment_id',
                                        e.target.value,
                                    )
                                }
                            >
                                <option value="">
                                    Tidak, cukup digantikan
                                </option>
                                {theirDuties.map((d) => (
                                    <option
                                        key={d.assignmentId}
                                        value={d.assignmentId}
                                    >
                                        {d.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="grid gap-2">
                        <Label htmlFor="swap-message">Pesan</Label>
                        <Input
                            id="swap-message"
                            value={form.data.message}
                            onChange={(e) =>
                                form.setData('message', e.target.value)
                            }
                        />
                    </div>
                    {form.errors.confirm && (
                        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                            <p>⚠ {form.errors.confirm}</p>
                            <Button
                                type="button"
                                size="sm"
                                className="mt-2"
                                onClick={() => form.setData('confirm', true)}
                            >
                                Ya, tetap kirim
                            </Button>
                        </div>
                    )}
                    <InputError
                        message={
                            (form.errors as Record<string, string | undefined>)
                                .assignment ?? form.errors.target_assignment_id
                        }
                    />
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={
                                form.processing || !form.data.target_user_id
                            }
                        >
                            {form.data.confirm
                                ? 'Kirim (sudah dikonfirmasi)'
                                : 'Kirim permintaan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

function LeaveForm({ teams }: { teams: TeamOption[] }) {
    const form = useForm({
        team_id: teams[0]?.id ?? '',
        starts_on: '',
        ends_on: '',
        reason: '',
    });
    const team = teams.find((t) => String(t.id) === String(form.data.team_id));

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.post('/pelayanan/jadwal/izin', {
                    preserveScroll: true,
                    onSuccess: () =>
                        form.reset('starts_on', 'ends_on', 'reason'),
                });
            }}
            className="flex flex-col gap-3 rounded-xl border p-5"
        >
            <h2 className="font-semibold">Ajukan izin</h2>
            {team && (
                <p className="text-sm text-muted-foreground">
                    Untuk jadwal bulan depan, ajukan paling lambat{' '}
                    {dateLabel(team.leaveDeadline)} agar tidak tercatat
                    terlambat.
                </p>
            )}
            {teams.length > 1 && (
                <select
                    aria-label="Tim"
                    className={selectClass}
                    value={form.data.team_id}
                    onChange={(e) =>
                        form.setData('team_id', Number(e.target.value))
                    }
                >
                    {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.name}
                        </option>
                    ))}
                </select>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                    <Label htmlFor="leave-from">Dari</Label>
                    <Input
                        id="leave-from"
                        type="date"
                        value={form.data.starts_on}
                        onChange={(e) =>
                            form.setData('starts_on', e.target.value)
                        }
                    />
                    <InputError message={form.errors.starts_on} />
                </div>
                <div className="grid gap-1">
                    <Label htmlFor="leave-to">Sampai</Label>
                    <Input
                        id="leave-to"
                        type="date"
                        value={form.data.ends_on}
                        onChange={(e) =>
                            form.setData('ends_on', e.target.value)
                        }
                    />
                    <InputError message={form.errors.ends_on} />
                </div>
            </div>
            <div className="grid gap-1">
                <Label htmlFor="leave-reason">Alasan</Label>
                <textarea
                    id="leave-reason"
                    rows={3}
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                />
                <InputError message={form.errors.reason} />
            </div>
            <Button
                type="submit"
                className="self-start"
                disabled={form.processing || teams.length === 0}
            >
                Kirim izin
            </Button>
        </form>
    );
}
