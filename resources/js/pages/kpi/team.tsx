import { Head, router, useForm } from '@inertiajs/react';
import { Plus, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import { Fragment, useState } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { MonthSwitcher } from '@/modules/kpi/month-nav';
import type {
    KpiRow,
    KpiSummary,
    KpiWeights,
    MonthNav,
} from '@/modules/kpi/types';

type Option = { value: string; label: string };

type Note = {
    id: number;
    name: string | null;
    type: string;
    typeLabel: string;
    date: string;
    note: string;
    author: string | null;
};

type Props = MonthNav & {
    team: { id: number; name: string };
    weights: KpiWeights;
    rows: KpiRow[];
    summary: KpiSummary;
    notes: Note[];
    members: Option[];
    noteTypes: Option[];
    can: { notes: boolean; weights: boolean };
    flash: string | null;
};

const selectClass =
    'h-9 rounded-md border border-input bg-transparent px-3 text-sm';

/** A team's Laporan KPI: a score per servant with its breakdown. */
export default function TeamKpi({
    team,
    weights,
    rows,
    summary,
    notes,
    members,
    noteTypes,
    can,
    flash,
    ...nav
}: Props) {
    const [open, setOpen] = useState<number | null>(null);
    const base = `/pelayanan/tim/${team.id}/kpi`;

    return (
        <>
            <Head title={`KPI ${team.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title={`Laporan KPI ${team.name}`}
                        description={`Setiap petugas mulai dari ${weights.base} poin dan berkurang menurut bobot di bawah. Hanya bahan pertimbangan; keputusan di tangan pimpinan.`}
                    />
                    <MonthSwitcher base={base} nav={nav} />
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
                    <Stat label="Rata-rata" value={summary.average ?? '–'} />
                    <Stat
                        label={`Di bawah ${weights.attention_below}`}
                        value={summary.attention}
                    />
                    <Stat label="Telat" value={summary.late} />
                    <Stat label="Tidak hadir" value={summary.absent} />
                </div>

                <div className="overflow-x-auto rounded-xl border">
                    <table className="w-full text-sm">
                        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                            <tr>
                                <th className="px-3 py-2">Nama</th>
                                <th className="px-3 py-2 text-right">Tugas</th>
                                <th className="px-3 py-2 text-right">Hadir</th>
                                <th className="px-3 py-2 text-right">Telat</th>
                                <th className="px-3 py-2 text-right">Absen</th>
                                <th className="px-3 py-2 text-right">Izin</th>
                                <th className="px-3 py-2 text-right">
                                    Catatan
                                </th>
                                <th className="px-3 py-2 text-right">KPI</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {rows.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={8}
                                        className="px-3 py-6 text-center text-muted-foreground"
                                    >
                                        Belum ada anggota aktif.
                                    </td>
                                </tr>
                            )}
                            {rows.map((row) => (
                                <Fragment key={row.userId}>
                                    <tr
                                        className="cursor-pointer hover:bg-muted/40"
                                        onClick={() =>
                                            setOpen(
                                                open === row.userId
                                                    ? null
                                                    : row.userId,
                                            )
                                        }
                                    >
                                        <td className="px-3 py-2">
                                            <p className="font-medium">
                                                {row.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {row.level}
                                            </p>
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.duties}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.present}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.late > 0
                                                ? `${row.late} (${row.lateMinutes}m)`
                                                : 0}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.absent}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.excused}
                                        </td>
                                        <td className="px-3 py-2 text-right tabular-nums">
                                            {row.notes.warning +
                                                row.notes.fatal +
                                                row.notes.behavior}
                                        </td>
                                        <td
                                            className={cn(
                                                'px-3 py-2 text-right font-display text-lg font-black tabular-nums',
                                                row.attention &&
                                                    'text-destructive',
                                            )}
                                        >
                                            {row.score}
                                        </td>
                                    </tr>
                                    {open === row.userId && (
                                        <tr className="bg-muted/30">
                                            <td
                                                colSpan={8}
                                                className="px-3 py-3"
                                            >
                                                {row.deductions.length === 0 ? (
                                                    <p className="text-muted-foreground">
                                                        Tidak ada pengurangan
                                                        poin.
                                                    </p>
                                                ) : (
                                                    <ul className="grid gap-1">
                                                        {row.deductions.map(
                                                            (d) => (
                                                                <li
                                                                    key={
                                                                        d.label
                                                                    }
                                                                    className="flex justify-between gap-4"
                                                                >
                                                                    <span>
                                                                        {
                                                                            d.label
                                                                        }
                                                                    </span>
                                                                    <span className="tabular-nums">
                                                                        −
                                                                        {
                                                                            d.points
                                                                        }
                                                                    </span>
                                                                </li>
                                                            ),
                                                        )}
                                                    </ul>
                                                )}
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            ))}
                        </tbody>
                    </table>
                </div>
                <p className="-mt-4 text-xs text-muted-foreground">
                    Klik baris untuk melihat rincian pengurangan poin.
                </p>

                <div className="grid gap-6 lg:grid-cols-2">
                    <section className="flex flex-col gap-4 rounded-xl border p-5">
                        <h2 className="font-semibold">Catatan pimpinan</h2>
                        {can.notes && (
                            <NoteForm
                                url={`${base}/catatan`}
                                members={members}
                                noteTypes={noteTypes}
                            />
                        )}
                        {notes.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Belum ada catatan bulan ini.
                            </p>
                        ) : (
                            <ul className="divide-y rounded-lg border">
                                {notes.map((note) => (
                                    <li
                                        key={note.id}
                                        className="flex items-start gap-3 px-3 py-2 text-sm"
                                    >
                                        <div className="flex-1">
                                            <p>
                                                <strong>{note.name}</strong> ·{' '}
                                                {note.typeLabel} · {note.date}
                                            </p>
                                            <p className="text-muted-foreground">
                                                {note.note}
                                            </p>
                                            {note.author && (
                                                <p className="text-xs text-muted-foreground">
                                                    oleh {note.author}
                                                </p>
                                            )}
                                        </div>
                                        {can.notes && (
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                aria-label="Hapus catatan"
                                                onClick={() =>
                                                    window.confirm(
                                                        'Hapus catatan ini?',
                                                    ) &&
                                                    router.delete(
                                                        `${base}/catatan/${note.id}`,
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                <Trash2 />
                                            </Button>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                    <WeightsForm
                        url={`${base}/bobot`}
                        weights={weights}
                        editable={can.weights}
                    />
                </div>
            </div>
        </>
    );
}

TeamKpi.layout = {
    breadcrumbs: [
        { title: 'Beranda Pelayanan', href: '/pelayanan' },
        { title: 'Dasbor Pimpinan', href: '/pelayanan/dasbor' },
    ],
};

function Stat({ label, value }: { label: string; value: number | string }) {
    return (
        <div className="rounded-xl border p-4">
            <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                {label}
            </p>
            <p className="font-display text-3xl font-black tabular-nums">
                {value}
            </p>
        </div>
    );
}

function NoteForm({
    url,
    members,
    noteTypes,
}: {
    url: string;
    members: Option[];
    noteTypes: Option[];
}) {
    const form = useForm({
        user_id: '',
        type: 'warning',
        occurred_on: new Date().toISOString().slice(0, 10),
        note: '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        form.post(url, {
            preserveScroll: true,
            onSuccess: () => form.reset('note'),
        });
    };

    return (
        <form
            onSubmit={submit}
            className="grid gap-3 rounded-lg bg-muted/40 p-3"
        >
            <div className="grid gap-3 sm:grid-cols-3">
                <div className="grid gap-1">
                    <Label htmlFor="note-user">Petugas</Label>
                    <select
                        id="note-user"
                        className={selectClass}
                        value={form.data.user_id}
                        onChange={(e) =>
                            form.setData('user_id', e.target.value)
                        }
                    >
                        <option value="">Pilih…</option>
                        {members.map((m) => (
                            <option key={m.value} value={m.value}>
                                {m.label}
                            </option>
                        ))}
                    </select>
                    <InputError message={form.errors.user_id} />
                </div>
                <div className="grid gap-1">
                    <Label htmlFor="note-type">Jenis</Label>
                    <select
                        id="note-type"
                        className={selectClass}
                        value={form.data.type}
                        onChange={(e) => form.setData('type', e.target.value)}
                    >
                        {noteTypes.map((t) => (
                            <option key={t.value} value={t.value}>
                                {t.label}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="grid gap-1">
                    <Label htmlFor="note-date">Tanggal</Label>
                    <Input
                        id="note-date"
                        type="date"
                        value={form.data.occurred_on}
                        onChange={(e) =>
                            form.setData('occurred_on', e.target.value)
                        }
                    />
                    <InputError message={form.errors.occurred_on} />
                </div>
            </div>
            <div className="grid gap-1">
                <Label htmlFor="note-text">Catatan</Label>
                <Input
                    id="note-text"
                    value={form.data.note}
                    onChange={(e) => form.setData('note', e.target.value)}
                    placeholder="Apa yang terjadi"
                />
                <InputError message={form.errors.note} />
            </div>
            <Button
                type="submit"
                size="sm"
                className="self-start"
                disabled={form.processing}
            >
                Simpan catatan
            </Button>
            <p className="text-xs text-muted-foreground">
                Petugas akan menerima notifikasi dan email.
            </p>
        </form>
    );
}

const fields: [keyof Omit<KpiWeights, 'late_tiers'>, string][] = [
    ['base', 'Nilai awal'],
    ['absent', 'Tidak hadir'],
    ['late_leave', 'Izin lewat batas'],
    ['sudden_leave', 'Izin mendadak'],
    ['leave_streak', 'Izin berturut-turut (kali)'],
    ['leave_streak_points', 'Poin izin berturut-turut'],
    ['warning', 'Teguran'],
    ['fatal', 'Kesalahan fatal'],
    ['behavior', 'Perilaku kurang baik'],
    ['attention_below', 'Tandai jika di bawah'],
];

function WeightsForm({
    url,
    weights,
    editable,
}: {
    url: string;
    weights: KpiWeights;
    editable: boolean;
}) {
    const form = useForm<KpiWeights>(weights);
    const errors = form.errors as Record<string, string | undefined>;

    const setTier = (index: number, key: 'from' | 'points', value: number) =>
        form.setData(
            'late_tiers',
            form.data.late_tiers.map((tier, i) =>
                i === index ? { ...tier, [key]: value } : tier,
            ),
        );

    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                form.put(url, { preserveScroll: true });
            }}
            className="flex flex-col gap-4 rounded-xl border p-5"
        >
            <div>
                <h2 className="font-semibold">Bobot KPI</h2>
                <p className="text-sm text-muted-foreground">
                    Poin yang dikurangi untuk setiap kejadian.
                </p>
            </div>
            <fieldset disabled={!editable} className="flex flex-col gap-4">
                <div className="grid gap-2">
                    <Label>Telat (tingkat tertinggi yang tercapai)</Label>
                    {form.data.late_tiers.map((tier, index) => (
                        <div
                            key={index}
                            className="flex items-center gap-2 text-sm"
                        >
                            <span>Mulai</span>
                            <Input
                                type="number"
                                min={1}
                                className="w-20"
                                value={tier.from}
                                onChange={(e) =>
                                    setTier(
                                        index,
                                        'from',
                                        Number(e.target.value),
                                    )
                                }
                                aria-label="Mulai menit"
                            />
                            <span>menit →</span>
                            <Input
                                type="number"
                                min={0}
                                className="w-20"
                                value={tier.points}
                                onChange={(e) =>
                                    setTier(
                                        index,
                                        'points',
                                        Number(e.target.value),
                                    )
                                }
                                aria-label="Poin"
                            />
                            <span>poin</span>
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="Hapus tingkat"
                                onClick={() =>
                                    form.setData(
                                        'late_tiers',
                                        form.data.late_tiers.filter(
                                            (_, i) => i !== index,
                                        ),
                                    )
                                }
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    ))}
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="self-start"
                        onClick={() =>
                            form.setData('late_tiers', [
                                ...form.data.late_tiers,
                                { from: 60, points: 15 },
                            ])
                        }
                    >
                        <Plus /> Tingkat telat
                    </Button>
                    <InputError
                        message={
                            Object.entries(errors).find(([k]) =>
                                k.startsWith('late_tiers'),
                            )?.[1]
                        }
                    />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                    {fields.map(([key, label]) => (
                        <div key={key} className="grid gap-1">
                            <Label htmlFor={`w-${key}`}>{label}</Label>
                            <Input
                                id={`w-${key}`}
                                type="number"
                                min={0}
                                value={form.data[key]}
                                onChange={(e) =>
                                    form.setData(key, Number(e.target.value))
                                }
                            />
                            <InputError message={errors[key]} />
                        </div>
                    ))}
                </div>
                {editable && (
                    <Button
                        type="submit"
                        className="self-start"
                        disabled={form.processing}
                    >
                        Simpan bobot
                    </Button>
                )}
            </fieldset>
            {!editable && (
                <p className="text-xs text-muted-foreground">
                    Hanya yang punya akses "Atur bobot KPI" yang dapat mengubah.
                </p>
            )}
        </form>
    );
}
