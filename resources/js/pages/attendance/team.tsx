import { Head, router, useForm } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Pencil } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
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
import { cn } from '@/lib/utils';
import type { AttendanceRow } from '@/modules/attendance/types';
import { statusClass } from '@/modules/attendance/types';

type Props = {
    team: { id: number; name: string };
    month: string;
    label: string;
    previous: string;
    next: string;
    events: {
        id: number;
        label: string;
        arriveBy: string;
        rows: AttendanceRow[];
    }[];
    summary: { present: number; late: number; absent: number; excused: number };
    reminders: { reminder_days: number; reminder_time: string };
    flash: string | null;
};

/** A team's attendance in a month, with corrections and reminder settings. */
export default function TeamAttendance({
    team,
    label,
    previous,
    next,
    events,
    summary,
    reminders,
    flash,
}: Props) {
    const [editing, setEditing] = useState<AttendanceRow | null>(null);
    const base = `/pelayanan/tim/${team.id}/absensi`;
    const settings = useForm(reminders);

    const cards: [keyof Props['summary'], string][] = [
        ['present', 'Tepat waktu'],
        ['late', 'Telat'],
        ['absent', 'Tidak hadir'],
        ['excused', 'Izin'],
    ];

    return (
        <>
            <Head title={`Absensi ${team.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title={`Absensi ${team.name}`}
                        description="Kehadiran per tugas. Koreksi tercatat di log beserta alasannya."
                    />
                    <div className="flex items-center gap-1 rounded-full border p-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            aria-label="Bulan sebelumnya"
                            onClick={() =>
                                router.get(`${base}?bulan=${previous}`)
                            }
                        >
                            <ChevronLeft />
                        </Button>
                        <span className="min-w-32 text-center text-sm font-medium">
                            {label}
                        </span>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            aria-label="Bulan berikutnya"
                            onClick={() => router.get(`${base}?bulan=${next}`)}
                        >
                            <ChevronRight />
                        </Button>
                    </div>
                </div>
                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {cards.map(([key, title]) => (
                        <div key={key} className="rounded-xl border p-4">
                            <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                {title}
                            </p>
                            <p className="font-display text-3xl font-black tabular-nums">
                                {summary[key]}
                            </p>
                        </div>
                    ))}
                </div>

                {events.length === 0 && (
                    <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Belum ada jadwal terbit di bulan ini.
                    </p>
                )}
                {events.map((event) => (
                    <section key={event.id} className="rounded-xl border">
                        <header className="border-b px-4 py-3">
                            <p className="font-semibold">{event.label}</p>
                            <p className="text-sm text-muted-foreground">
                                Harus tiba {event.arriveBy}
                            </p>
                        </header>
                        <ul className="divide-y">
                            {event.rows.map((row) => (
                                <li
                                    key={row.assignmentId}
                                    className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm"
                                >
                                    <span className="w-48 font-medium">
                                        {row.name}
                                    </span>
                                    <span className="w-36 text-muted-foreground">
                                        {row.position}
                                    </span>
                                    <span
                                        className={cn(
                                            'rounded-full px-2.5 py-0.5 text-xs font-medium',
                                            statusClass[row.status],
                                        )}
                                    >
                                        {row.statusLabel}
                                    </span>
                                    {row.checkin && (
                                        <span className="text-muted-foreground">
                                            {row.checkin.time} ·{' '}
                                            {row.checkin.method}
                                        </span>
                                    )}
                                    {row.checkin?.note && (
                                        <span className="text-muted-foreground italic">
                                            "{row.checkin.note}"
                                        </span>
                                    )}
                                    <span className="text-muted-foreground">
                                        {row.confirmed ? '✓ siap' : ''}
                                    </span>
                                    {row.status !== 'excused' && (
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            className="ml-auto"
                                            aria-label="Koreksi"
                                            onClick={() => setEditing(row)}
                                        >
                                            <Pencil />
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}

                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        settings.put(`${base}/pengingat`, {
                            preserveScroll: true,
                        });
                    }}
                    className="flex max-w-xl flex-wrap items-end gap-3 rounded-xl border p-5"
                >
                    <div className="w-full">
                        <h2 className="font-semibold">Pengingat tugas</h2>
                        <p className="text-sm text-muted-foreground">
                            Email &amp; notifikasi dikirim setiap hari selama
                            beberapa hari sebelum tugas, sampai petugas menekan
                            "Siap bertugas".
                        </p>
                    </div>
                    <div className="grid gap-1">
                        <Label htmlFor="reminder-days">
                            Berapa hari sebelumnya
                        </Label>
                        <Input
                            id="reminder-days"
                            type="number"
                            min={0}
                            max={14}
                            className="w-28"
                            value={settings.data.reminder_days}
                            onChange={(e) =>
                                settings.setData(
                                    'reminder_days',
                                    Number(e.target.value),
                                )
                            }
                        />
                    </div>
                    <div className="grid gap-1">
                        <Label htmlFor="reminder-time">Jam kirim</Label>
                        <Input
                            id="reminder-time"
                            type="time"
                            className="w-32"
                            value={settings.data.reminder_time}
                            onChange={(e) =>
                                settings.setData(
                                    'reminder_time',
                                    e.target.value,
                                )
                            }
                        />
                    </div>
                    <Button type="submit" disabled={settings.processing}>
                        Simpan
                    </Button>
                    <InputError
                        message={
                            settings.errors.reminder_days ??
                            settings.errors.reminder_time
                        }
                    />
                </form>
            </div>
            {editing && (
                <CorrectDialog
                    url={`${base}/${editing.assignmentId}/koreksi`}
                    row={editing}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}

TeamAttendance.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};

function CorrectDialog({
    url,
    row,
    onClose,
}: {
    url: string;
    row: AttendanceRow;
    onClose: () => void;
}) {
    const form = useForm({
        present: row.checkin !== null,
        late_minutes: row.checkin?.lateMinutes ?? 0,
        note: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(url, { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <DialogHeader>
                        <DialogTitle>Koreksi absensi {row.name}</DialogTitle>
                        <DialogDescription>
                            {row.position} · {row.event} {row.dateLabel}.
                            Petugas diberi tahu.
                        </DialogDescription>
                    </DialogHeader>
                    <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                            checked={form.data.present}
                            onCheckedChange={(c) =>
                                form.setData('present', c === true)
                            }
                        />
                        Hadir
                    </label>
                    {form.data.present && (
                        <div className="grid gap-1">
                            <Label htmlFor="late">Telat (menit)</Label>
                            <Input
                                id="late"
                                type="number"
                                min={0}
                                value={form.data.late_minutes}
                                onChange={(e) =>
                                    form.setData(
                                        'late_minutes',
                                        Number(e.target.value),
                                    )
                                }
                            />
                        </div>
                    )}
                    <div className="grid gap-1">
                        <Label htmlFor="note">Alasan koreksi</Label>
                        <Input
                            id="note"
                            value={form.data.note}
                            onChange={(e) =>
                                form.setData('note', e.target.value)
                            }
                        />
                        <InputError message={form.errors.note} />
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
