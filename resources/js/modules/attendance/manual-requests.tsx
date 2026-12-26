import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import { TimeField } from '@/components/date-field';
import InputError from '@/components/input-error';
import { SectionHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AttendanceRow } from './types';

const clock = (time: string) => time.replace(':', '.');

/** "Lupa absen": a servant asks for a duty to count after all. */
export function ManualRequestDialog({
    duty,
    onClose,
}: {
    duty: AttendanceRow;
    onClose: () => void;
}) {
    const form = useForm({ arrived_at: duty.arriveBy, reason: '' });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <FormDialog
            onClose={onClose}
            title="Absen manual"
            description={`${duty.position}, ${duty.event} ${duty.dateLabel}`}
            onSubmit={() =>
                form.post(`/pelayanan/absen/${duty.assignmentId}/manual`, {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            submitLabel="Kirim"
            size="sm"
        >
            <div className="grid gap-1">
                <Label htmlFor="arrived-at">Jam tiba</Label>
                <TimeField
                    id="arrived-at"
                    value={form.data.arrived_at}
                    onChange={(value) => form.setData('arrived_at', value)}
                />
                <InputError message={errors.arrived_at} />
            </div>
            <div className="grid gap-1">
                <Label htmlFor="manual-reason">Alasan</Label>
                <Input
                    id="manual-reason"
                    value={form.data.reason}
                    onChange={(e) => form.setData('reason', e.target.value)}
                    placeholder="Contoh: HP habis baterai"
                />
                <InputError message={errors.reason ?? errors.assignment} />
            </div>
        </FormDialog>
    );
}

/** What waits for a decision, above the month's list. */
export function ManualRequestList({
    base,
    rows,
}: {
    base: string;
    rows: (AttendanceRow & { service: string })[];
}) {
    const [refusing, setRefusing] = useState<AttendanceRow | null>(null);
    const [busy, setBusy] = useState(false);

    if (rows.length === 0) {
        return null;
    }

    return (
        <section className="flex flex-col gap-3">
            <SectionHeader title={`Absen manual (${rows.length})`} />
            <ul className="divide-y panel p-0">
                {rows.map((row) => (
                    <li
                        key={row.assignmentId}
                        className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4"
                    >
                        <div className="min-w-56 flex-1">
                            <p className="font-medium">{row.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {row.position} · {row.service}
                            </p>
                            <p className="mt-1 text-sm">
                                Tiba {clock(row.request!.arrivedAt)}
                                {row.request!.lateMinutes > 0 &&
                                    `, telat ${row.request!.lateMinutes} menit`}
                                . {row.request!.reason}
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() => setRefusing(row)}
                            >
                                Tolak
                            </Button>
                            <Button
                                disabled={busy}
                                onClick={() =>
                                    router.post(
                                        `${base}/${row.assignmentId}/tinjau`,
                                        { decision: 'approve' },
                                        {
                                            preserveScroll: true,
                                            onStart: () => setBusy(true),
                                            onFinish: () => setBusy(false),
                                        },
                                    )
                                }
                            >
                                Setujui
                            </Button>
                        </div>
                    </li>
                ))}
            </ul>
            {refusing && (
                <RefuseDialog
                    url={`${base}/${refusing.assignmentId}/tinjau`}
                    name={refusing.name}
                    onClose={() => setRefusing(null)}
                />
            )}
        </section>
    );
}

function RefuseDialog({
    url,
    name,
    onClose,
}: {
    url: string;
    name: string | null;
    onClose: () => void;
}) {
    const form = useForm({ decision: 'reject', note: '' });

    return (
        <FormDialog
            onClose={onClose}
            title={`Tolak absen ${name ?? ''}`}
            onSubmit={() =>
                form.post(url, { preserveScroll: true, onSuccess: onClose })
            }
            processing={form.processing}
            submitLabel="Tolak"
            submitVariant="destructive"
            size="sm"
        >
            <div className="grid gap-1">
                <Label htmlFor="refuse-note">Alasan</Label>
                <Input
                    id="refuse-note"
                    value={form.data.note}
                    onChange={(e) => form.setData('note', e.target.value)}
                    placeholder="Contoh: tidak hadir"
                />
                <InputError message={form.errors.note} />
            </div>
        </FormDialog>
    );
}
