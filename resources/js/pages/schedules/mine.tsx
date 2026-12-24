import { Head, router, useForm } from '@inertiajs/react';
import { SelectField } from '@/components/select-field';
import {
    CalendarCheck,
    CalendarHeart,
    CalendarOff,
    Repeat,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LeaveDialog } from '@/modules/schedules/leave-dialog';
import type { SwapRow, TeamOption } from '@/modules/schedules/types';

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
    venue?: string | null;
    rehearsalNotes?: string | null;
    songs?: string | null;
    notes?: string | null;
    status: 'assigned' | 'excused';
    statusLabel: string;
    viaSwap: boolean;
    canSwap: boolean;
};

type Props = {
    duties: Duty[];
    incoming: SwapRow[];
    teams: TeamOption[];
    flash: string | null;
};

/** A servant's own duties, tukar jadwal and izin. */
export default function MySchedule({ duties, incoming, teams, flash }: Props) {
    const [swapping, setSwapping] = useState<Duty | null>(null);
    const [requestingLeave, setRequestingLeave] = useState(false);
    const answer = (swap: SwapRow, decision: 'accept' | 'decline') =>
        router.post(
            `/pelayanan/jadwal/tukar/${swap.id}/jawab`,
            { decision },
            { preserveScroll: true },
        );

    return (
        <>
            <Head title="Jadwal Saya" />
            <div className="flex flex-1 flex-col gap-8 p-6">
                <PageHeader
                    icon={CalendarHeart}
                    title="Jadwal Saya"
                    actions={
                        <>
                            <Button
                                onClick={() => setRequestingLeave(true)}
                                disabled={teams.length === 0}
                            >
                                <CalendarOff />
                                Ajukan izin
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

                {incoming.length > 0 && (
                    <section className="flex flex-col gap-3">
                        <SectionHeader title="Permintaan tukar" />
                        {incoming.map((swap) => (
                            <div
                                key={swap.id}
                                className="flex flex-col gap-2 panel p-4"
                            >
                                <p>
                                    <strong>{swap.from}</strong> minta
                                    digantikan: {swap.duty}
                                </p>
                                {swap.exchange && (
                                    <p className="text-sm">
                                        Ditukar dengan tugas Anda:{' '}
                                        {swap.exchange}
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
                                        className="text-sm font-medium text-foreground"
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
                    <SectionHeader title="Tugas mendatang" />
                    {duties.length === 0 && (
                        <EmptyState
                            icon={CalendarCheck}
                            title="Belum ada tugas"
                        />
                    )}
                    <ul className="grid gap-3 md:grid-cols-2">
                        {duties.map((duty) => (
                            <li
                                key={duty.assignmentId}
                                className="flex flex-col gap-2 panel p-4"
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-medium text-muted-foreground">
                                            {duty.dateLabel}
                                        </p>
                                        <p className="text-lg font-semibold tracking-tight">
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
                                {(
                                    [
                                        ['Tempat', duty.venue],
                                        ['Jadwal latihan', duty.rehearsalNotes],
                                        ['Daftar lagu', duty.songs],
                                        ['Catatan', duty.notes],
                                    ] as const
                                ).map(([label, value]) =>
                                    value ? (
                                        <div key={label} className="text-sm">
                                            <p className="text-xs text-muted-foreground">
                                                {label}
                                            </p>
                                            <p className="whitespace-pre-line">
                                                {value}
                                            </p>
                                        </div>
                                    ) : null,
                                )}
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
            </div>

            {requestingLeave && (
                <LeaveDialog
                    teams={teams}
                    onClose={() => setRequestingLeave(false)}
                />
            )}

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

    const submit = () => {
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
        <FormDialog
            onClose={onClose}
            title="Tukar jadwal"
            description={`${duty.position} · ${duty.event}, ${duty.dateLabel}`}
            onSubmit={submit}
            processing={form.processing}
            canSubmit={form.data.target_user_id !== ''}
            submitLabel={
                form.data.confirm
                    ? 'Kirim (sudah dikonfirmasi)'
                    : 'Kirim permintaan'
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="swap-target">Rekan pengganti</Label>
                <SelectField
                    id="swap-target"
                    value={form.data.target_user_id}
                    onChange={(value) => {
                        form.setData((data) => ({
                            ...data,
                            target_user_id: value,
                            target_assignment_id: '',
                            confirm: false,
                        }));
                    }}
                    placeholder="Pilih rekan"
                    options={(team?.members ?? []).map((m) => ({
                        value: String(m.userId),
                        label: m.name,
                    }))}
                />
                <InputError message={form.errors.target_user_id} />
            </div>
            {theirDuties.length > 0 && (
                <div className="grid gap-2">
                    <Label htmlFor="swap-exchange">
                        Ambil salah satu tugasnya (opsional)
                    </Label>
                    <SelectField
                        id="swap-exchange"
                        value={form.data.target_assignment_id}
                        onChange={(value) =>
                            form.setData('target_assignment_id', value)
                        }
                        options={[
                            { value: '', label: 'Tidak, cukup digantikan' },
                            ...theirDuties.map((d) => ({
                                value: String(d.assignmentId),
                                label: d.label,
                            })),
                        ]}
                    />
                </div>
            )}
            <div className="grid gap-2">
                <Label htmlFor="swap-message">Pesan</Label>
                <Input
                    id="swap-message"
                    value={form.data.message}
                    onChange={(e) => form.setData('message', e.target.value)}
                />
            </div>
            {form.errors.confirm && (
                <div className="rounded-lg border border-foreground/25 bg-foreground/5 p-3 text-sm">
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
        </FormDialog>
    );
}
