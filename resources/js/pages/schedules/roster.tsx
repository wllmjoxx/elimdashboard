import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Download,
    Pencil,
    Plus,
    Send,
    Trash2,
    Upload,
    UserPlus,
} from 'lucide-react';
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
import { cn } from '@/lib/utils';
import type {
    EventRow,
    Need,
    PositionRow,
    Preview,
    RosterData,
    Settings,
} from '@/modules/schedules/types';
import { dateLabel, teamUrl, weekdays } from '@/modules/schedules/types';

type Member = { userId: number; name: string; level: string };

type Props = {
    team: { id: number; name: string };
    roster: RosterData;
    positions: PositionRow[];
    members: Member[];
    settings: Settings;
    warnings: string[];
    preview: Preview | null;
    flash: string | null;
};

type Tab = 'jadwal' | 'excel' | 'pengaturan';

const statusStyle: Record<RosterData['status'], string> = {
    draft: 'bg-muted text-muted-foreground',
    submitted: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    published: 'bg-green-600/15 text-green-700 dark:text-green-400',
    rejected: 'bg-destructive/15 text-destructive',
};

/** A team's month: services, who serves, Excel, and Ketua + Koordinator approval. */
export default function RosterPage(props: Props) {
    const { team, roster, warnings, flash } = props;
    const [tab, setTab] = useState<Tab>('jadwal');
    const [rejecting, setRejecting] = useState(false);
    const month = roster.month;
    const post = (path: string) =>
        router.post(
            teamUrl(team.id, path, month),
            {},
            { preserveScroll: true },
        );

    return (
        <>
            <Head title={`Jadwal ${team.name} ${roster.label}`} />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <Heading
                        title={`Jadwal ${team.name}`}
                        description={`Terbit ${dateLabel(roster.publishOn)} · batas izin tepat waktu ${dateLabel(roster.leaveDeadline)}`}
                    />
                    <div className="flex items-center gap-1 rounded-full border p-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            aria-label="Bulan sebelumnya"
                            onClick={() =>
                                router.get(
                                    teamUrl(team.id, '', roster.previous),
                                )
                            }
                        >
                            <ChevronLeft />
                        </Button>
                        <span className="min-w-32 text-center text-sm font-medium">
                            {roster.label}
                        </span>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            aria-label="Bulan berikutnya"
                            onClick={() =>
                                router.get(teamUrl(team.id, '', roster.next))
                            }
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
                {warnings.length > 0 && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
                        <p className="font-medium">
                            Perhatian (tetap tersimpan):
                        </p>
                        <ul className="list-disc pl-5">
                            {warnings.map((warning) => (
                                <li key={warning}>{warning}</li>
                            ))}
                        </ul>
                    </div>
                )}

                <section className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
                    <span
                        className={cn(
                            'rounded-full px-3 py-1 text-xs font-medium',
                            statusStyle[roster.status],
                        )}
                    >
                        {roster.statusLabel}
                    </span>
                    <span className="text-sm text-muted-foreground">
                        Ketua:{' '}
                        {roster.approvals.leader
                            ? `✓ ${roster.approvals.leader.name}`
                            : 'belum'}{' '}
                        · Koordinator:{' '}
                        {roster.approvals.coordinator
                            ? `✓ ${roster.approvals.coordinator.name}`
                            : 'belum'}
                    </span>
                    <div className="ml-auto flex flex-wrap gap-2">
                        {roster.can.submit && (
                            <Button onClick={() => post('/kirim')}>
                                <Send />
                                Kirim untuk disetujui
                            </Button>
                        )}
                        {roster.can.approve && (
                            <Button onClick={() => post('/setujui')}>
                                Setujui
                            </Button>
                        )}
                        {roster.can.reject && (
                            <Button
                                variant="outline"
                                onClick={() => setRejecting(true)}
                            >
                                Kembalikan
                            </Button>
                        )}
                    </div>
                    {roster.rejectionNote && (
                        <p className="w-full text-sm text-destructive">
                            Catatan perbaikan: {roster.rejectionNote}
                        </p>
                    )}
                </section>

                {roster.can.manage && (
                    <div role="tablist" className="flex gap-1 border-b">
                        {(
                            [
                                ['jadwal', 'Jadwal'],
                                ['excel', 'Excel'],
                                ['pengaturan', 'Posisi & pengaturan'],
                            ] as [Tab, string][]
                        ).map(([key, title]) => (
                            <button
                                key={key}
                                role="tab"
                                type="button"
                                aria-selected={tab === key}
                                onClick={() => setTab(key)}
                                className={cn(
                                    '-mb-px border-b-2 border-transparent px-4 py-2 font-condensed text-sm tracking-[0.15em] uppercase',
                                    tab === key
                                        ? 'border-flame'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {title}
                            </button>
                        ))}
                    </div>
                )}

                {tab === 'jadwal' && <ScheduleTab {...props} />}
                {tab === 'excel' && <ExcelTab {...props} />}
                {tab === 'pengaturan' && <SettingsTab {...props} />}
            </div>

            {rejecting && (
                <RejectDialog
                    url={teamUrl(team.id, '/kembalikan', month)}
                    onClose={() => setRejecting(false)}
                />
            )}
        </>
    );
}

RosterPage.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};

function ScheduleTab({ team, roster, members }: Props) {
    const [assigning, setAssigning] = useState<{
        event: EventRow;
        need: Need;
    } | null>(null);
    const [editing, setEditing] = useState<EventRow | 'new' | null>(null);
    const manage = roster.can.manage;

    const setNeed = (event: EventRow, positionId: number, needed: number) =>
        router.put(
            teamUrl(team.id, `/ibadah/${event.id}/kebutuhan`),
            { position_id: positionId, needed },
            { preserveScroll: true },
        );

    const remove = (event: EventRow) => {
        if (window.confirm(`Hapus ${event.name} ${event.dateLabel}?`)) {
            router.delete(teamUrl(team.id, `/ibadah/${event.id}`), {
                preserveScroll: true,
            });
        }
    };

    return (
        <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
            <div className="flex flex-col gap-4">
                {manage && (
                    <div className="flex flex-wrap gap-2">
                        {roster.events.length === 0 && (
                            <Button
                                onClick={() =>
                                    router.post(
                                        teamUrl(team.id, '/buat', roster.month),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Buat dari ibadah rutin
                            </Button>
                        )}
                        <Button
                            variant="outline"
                            onClick={() => setEditing('new')}
                        >
                            <Plus />
                            Tambah ibadah
                        </Button>
                    </div>
                )}
                {roster.events.length === 0 && (
                    <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Belum ada ibadah di bulan ini.
                    </p>
                )}
                {roster.events.map((event) => (
                    <article key={event.id} className="rounded-xl border p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                    {event.dateLabel}
                                </p>
                                <p className="font-display text-xl font-black tracking-tight">
                                    {event.name}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Mulai {event.startsAt}
                                    {event.rehearsalAt &&
                                        ` · latihan ${event.rehearsalAt}`}{' '}
                                    · harus tiba{' '}
                                    <strong className="text-foreground">
                                        {event.arriveBy}
                                    </strong>
                                </p>
                            </div>
                            {manage && (
                                <div className="flex">
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Ubah ibadah"
                                        onClick={() => setEditing(event)}
                                    >
                                        <Pencil />
                                    </Button>
                                    <Button
                                        size="icon"
                                        variant="ghost"
                                        aria-label="Hapus ibadah"
                                        onClick={() => remove(event)}
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            )}
                        </div>
                        <ul className="mt-4 flex flex-col divide-y">
                            {event.needs.map((need) => (
                                <li
                                    key={need.positionId}
                                    className="flex flex-wrap items-center gap-3 py-2"
                                >
                                    <span className="w-40 font-medium">
                                        {need.position}
                                    </span>
                                    {manage ? (
                                        <Input
                                            type="number"
                                            min={0}
                                            max={50}
                                            defaultValue={need.needed}
                                            aria-label={`Jumlah ${need.position}`}
                                            className="h-8 w-16"
                                            onBlur={(e) =>
                                                Number(e.target.value) !==
                                                    need.needed &&
                                                setNeed(
                                                    event,
                                                    need.positionId,
                                                    Number(e.target.value),
                                                )
                                            }
                                        />
                                    ) : (
                                        <span className="text-sm text-muted-foreground">
                                            {need.needed} orang
                                        </span>
                                    )}
                                    <div className="flex flex-1 flex-wrap gap-1.5">
                                        {need.people.map((person) => (
                                            <Badge
                                                key={person.assignmentId}
                                                variant={
                                                    person.status === 'assigned'
                                                        ? 'secondary'
                                                        : 'outline'
                                                }
                                            >
                                                {person.name}
                                                {person.status !== 'assigned' &&
                                                    ` (${person.statusLabel})`}
                                                {person.viaSwap && ' ⇄'}
                                            </Badge>
                                        ))}
                                        {need.people.filter(
                                            (p) => p.status === 'assigned',
                                        ).length < need.needed && (
                                            <span className="text-xs text-amber-600">
                                                kurang{' '}
                                                {need.needed -
                                                    need.people.filter(
                                                        (p) =>
                                                            p.status ===
                                                            'assigned',
                                                    ).length}
                                            </span>
                                        )}
                                    </div>
                                    {manage && (
                                        <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                                setAssigning({ event, need })
                                            }
                                        >
                                            <UserPlus />
                                            Atur
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </article>
                ))}
            </div>

            <aside className="flex flex-col gap-3 rounded-xl border p-5 xl:self-start">
                <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                    Izin bulan ini
                </h2>
                {roster.leaves.length === 0 && (
                    <p className="text-sm text-muted-foreground">Tidak ada.</p>
                )}
                {roster.leaves.map((leave) => (
                    <div key={leave.id} className="text-sm">
                        <p className="font-medium">{leave.name}</p>
                        <p className="text-muted-foreground">
                            {leave.range} · {leave.statusLabel}
                        </p>
                    </div>
                ))}
                <Link
                    href={`/pelayanan/tim/${team.id}/izin`}
                    className="text-sm underline"
                >
                    Kelola izin
                </Link>
            </aside>

            {assigning && (
                <AssignDialog
                    teamId={team.id}
                    event={assigning.event}
                    need={assigning.need}
                    members={members}
                    onClose={() => setAssigning(null)}
                />
            )}
            {editing && (
                <EventDialog
                    teamId={team.id}
                    month={roster.month}
                    event={editing === 'new' ? null : editing}
                    onClose={() => setEditing(null)}
                />
            )}
        </div>
    );
}

function AssignDialog({
    teamId,
    event,
    need,
    members,
    onClose,
}: {
    teamId: number;
    event: EventRow;
    need: Need;
    members: Member[];
    onClose: () => void;
}) {
    const [chosen, setChosen] = useState<number[]>(
        need.people.filter((p) => p.status === 'assigned').map((p) => p.userId),
    );
    const [search, setSearch] = useState('');
    const [errors, setErrors] = useState<string | null>(null);
    const shown = members.filter((m) =>
        m.name.toLowerCase().includes(search.toLowerCase()),
    );

    const save = () =>
        router.put(
            teamUrl(teamId, `/ibadah/${event.id}/petugas`),
            { position_id: need.positionId, user_ids: chosen },
            {
                preserveScroll: true,
                onSuccess: onClose,
                onError: (e) => setErrors(e.user_ids ?? e.roster ?? null),
            },
        );

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {need.position} · {event.name}
                    </DialogTitle>
                    <DialogDescription>
                        {event.dateLabel}. Pilih {need.needed} orang (
                        {chosen.length} dipilih).
                    </DialogDescription>
                </DialogHeader>
                <Input
                    placeholder="Cari nama"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />
                <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
                    {shown.map((member) => (
                        <label
                            key={member.userId}
                            className="flex items-center gap-2 text-sm"
                        >
                            <Checkbox
                                checked={chosen.includes(member.userId)}
                                onCheckedChange={(checked) =>
                                    setChosen(
                                        checked === true
                                            ? [...chosen, member.userId]
                                            : chosen.filter(
                                                  (id) => id !== member.userId,
                                              ),
                                    )
                                }
                            />
                            {member.name}
                            <span className="text-muted-foreground">
                                · {member.level}
                            </span>
                        </label>
                    ))}
                </div>
                <InputError message={errors ?? undefined} />
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>
                        Batal
                    </Button>
                    <Button onClick={save}>Simpan</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function EventDialog({
    teamId,
    month,
    event,
    onClose,
}: {
    teamId: number;
    month: string;
    event: EventRow | null;
    onClose: () => void;
}) {
    const form = useForm({
        name: event?.name ?? 'Ibadah',
        date: event?.date ?? `${month}-01`,
        starts_at: event?.startsAt ?? '08:00',
        rehearsal_at: event?.rehearsalAt ?? '',
        arrive_by: event?.arriveBy ?? '',
        notes: event?.notes ?? '',
    });

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: onClose };

        if (event) {
            form.put(teamUrl(teamId, `/ibadah/${event.id}`), options);
        } else {
            form.post(teamUrl(teamId, '/ibadah', month), options);
        }
    };

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form onSubmit={submit} className="flex flex-col gap-4">
                    <DialogHeader>
                        <DialogTitle>
                            {event ? 'Ubah ibadah' : 'Tambah ibadah'}
                        </DialogTitle>
                        <DialogDescription>
                            Kosongkan "harus tiba" agar dihitung otomatis dari
                            jam latihan atau jam mulai.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-2">
                        <Label htmlFor="ev-name">Nama</Label>
                        <Input
                            id="ev-name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="ev-date">Tanggal</Label>
                            <Input
                                id="ev-date"
                                type="date"
                                value={form.data.date}
                                onChange={(e) =>
                                    form.setData('date', e.target.value)
                                }
                            />
                            <InputError message={form.errors.date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="ev-start">Jam mulai</Label>
                            <Input
                                id="ev-start"
                                type="time"
                                value={form.data.starts_at}
                                onChange={(e) =>
                                    form.setData('starts_at', e.target.value)
                                }
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="ev-rehearsal">Jam latihan</Label>
                            <Input
                                id="ev-rehearsal"
                                type="time"
                                value={form.data.rehearsal_at}
                                onChange={(e) =>
                                    form.setData('rehearsal_at', e.target.value)
                                }
                            />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="ev-arrive">Harus tiba</Label>
                            <Input
                                id="ev-arrive"
                                type="time"
                                value={form.data.arrive_by}
                                onChange={(e) =>
                                    form.setData('arrive_by', e.target.value)
                                }
                            />
                        </div>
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

function ExcelTab({ team, roster, preview }: Props) {
    const form = useForm<{ file: File | null }>({ file: null });

    const upload = (e: FormEvent) => {
        e.preventDefault();
        form.post(teamUrl(team.id, '/unggah', roster.month), {
            preserveScroll: true,
            forceFormData: true,
        });
    };

    const confirm = () =>
        router.post(
            teamUrl(team.id, '/unggah/simpan', roster.month),
            { token: preview?.token },
            { preserveScroll: true },
        );

    return (
        <div className="flex flex-col gap-6">
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>
                    Pastikan ibadah dan jumlah orang per posisi sudah benar di
                    tab Jadwal.
                </li>
                <li>Unduh template, isi email petugas di kolom Email.</li>
                <li>Unggah, periksa pratinjau, lalu simpan.</li>
            </ol>
            <div className="flex flex-wrap gap-3">
                <Button asChild variant="outline">
                    <a href={teamUrl(team.id, '/template', roster.month)}>
                        <Download />
                        Unduh template {roster.label}
                    </a>
                </Button>
                <form
                    onSubmit={upload}
                    className="flex flex-wrap items-center gap-2"
                >
                    <Input
                        type="file"
                        accept=".xlsx"
                        className="w-64"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                    />
                    <Button
                        type="submit"
                        disabled={!form.data.file || form.processing}
                    >
                        <Upload />
                        Unggah &amp; pratinjau
                    </Button>
                </form>
            </div>
            <InputError message={form.errors.file} />

            {preview && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm">
                        {preview.rows.length} baris · {preview.errors} kesalahan
                        · {preview.warnings} peringatan
                    </p>
                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full text-sm">
                            <thead className="bg-muted/50 text-left">
                                <tr>
                                    <th className="px-3 py-2">Baris</th>
                                    <th className="px-3 py-2">Ibadah</th>
                                    <th className="px-3 py-2">Posisi</th>
                                    <th className="px-3 py-2">Petugas</th>
                                    <th className="px-3 py-2">Catatan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {preview.rows.map((row) => (
                                    <tr
                                        key={row.line}
                                        className={cn(
                                            row.errors.length > 0 &&
                                                'bg-destructive/5',
                                        )}
                                    >
                                        <td className="px-3 py-2">
                                            {row.line}
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.event ?? row.code}
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.position}
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.people
                                                .map((p) => p.name ?? p.email)
                                                .join(', ') || '-'}
                                        </td>
                                        <td className="px-3 py-2">
                                            {row.errors.map((e) => (
                                                <p
                                                    key={e}
                                                    className="text-destructive"
                                                >
                                                    {e}
                                                </p>
                                            ))}
                                            {row.warnings.map((w) => (
                                                <p
                                                    key={w}
                                                    className="text-amber-600"
                                                >
                                                    {w}
                                                </p>
                                            ))}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {preview.token ? (
                        <Button className="self-start" onClick={confirm}>
                            Simpan {preview.rows.length} baris
                        </Button>
                    ) : (
                        <p className="text-sm text-destructive">
                            Perbaiki kesalahan di berkas lalu unggah ulang.
                        </p>
                    )}
                </div>
            )}
        </div>
    );
}

function SettingsTab({ team, positions, settings }: Props) {
    const position = useForm({
        name: '',
        default_slots: 1,
        sort: positions.length,
    });
    const form = useForm<Settings>(settings);

    const addPosition = (e: FormEvent) => {
        e.preventDefault();
        position.post(`/pelayanan/tim/${team.id}/jadwal/posisi`, {
            preserveScroll: true,
            onSuccess: () => position.reset(),
        });
    };

    const save = (e: FormEvent) => {
        e.preventDefault();
        form.put(`/pelayanan/tim/${team.id}/jadwal/pengaturan`, {
            preserveScroll: true,
        });
    };

    const services = form.data.services;
    const setService = (
        index: number,
        change: Partial<Settings['services'][number]>,
    ) =>
        form.setData(
            'services',
            services.map((s, i) => (i === index ? { ...s, ...change } : s)),
        );

    const numberField = (
        key: Exclude<keyof Settings, 'services'>,
        label: string,
        hint: string,
    ) => (
        <div className="grid gap-1">
            <Label htmlFor={key}>{label}</Label>
            <Input
                id={key}
                type="number"
                value={form.data[key]}
                onChange={(e) => form.setData(key, Number(e.target.value))}
            />
            <p className="text-xs text-muted-foreground">{hint}</p>
            <InputError message={form.errors[key]} />
        </div>
    );

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <section className="flex flex-col gap-4 rounded-xl border p-5">
                <h2 className="font-semibold">Posisi tugas</h2>
                <ul className="flex flex-col divide-y">
                    {positions.map((p) => (
                        <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 py-2"
                        >
                            <span>
                                {p.name}{' '}
                                <span className="text-muted-foreground">
                                    · {p.defaultSlots} orang
                                </span>
                            </span>
                            <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Hapus ${p.name}`}
                                onClick={() =>
                                    window.confirm(
                                        `Hapus posisi ${p.name}? Petugasnya di semua jadwal ikut terhapus.`,
                                    ) &&
                                    router.delete(
                                        `/pelayanan/tim/${team.id}/jadwal/posisi/${p.id}`,
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                <Trash2 />
                            </Button>
                        </li>
                    ))}
                </ul>
                <form
                    onSubmit={addPosition}
                    className="flex flex-wrap items-end gap-2"
                >
                    <div className="grid flex-1 gap-1">
                        <Label htmlFor="pos-name">Posisi baru</Label>
                        <Input
                            id="pos-name"
                            value={position.data.name}
                            placeholder="mis. Operator Slide"
                            onChange={(e) =>
                                position.setData('name', e.target.value)
                            }
                        />
                    </div>
                    <div className="grid w-24 gap-1">
                        <Label htmlFor="pos-slots">Orang</Label>
                        <Input
                            id="pos-slots"
                            type="number"
                            min={1}
                            value={position.data.default_slots}
                            onChange={(e) =>
                                position.setData(
                                    'default_slots',
                                    Number(e.target.value),
                                )
                            }
                        />
                    </div>
                    <Button type="submit" disabled={position.processing}>
                        <Plus />
                        Tambah
                    </Button>
                </form>
                <InputError message={position.errors.name} />
            </section>

            <form
                onSubmit={save}
                className="flex flex-col gap-4 rounded-xl border p-5"
            >
                <h2 className="font-semibold">Pengaturan jadwal</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    {numberField(
                        'publish_day',
                        'Tanggal jadwal terbit',
                        'Tanggal di bulan sebelumnya.',
                    )}
                    {numberField(
                        'leave_deadline_days',
                        'Batas izin (H-x)',
                        'Hari sebelum jadwal terbit.',
                    )}
                    {numberField(
                        'sudden_leave_hours',
                        'Izin mendadak (jam)',
                        'Kurang dari ini sebelum harus tiba.',
                    )}
                    {numberField(
                        'arrive_minutes_before_service',
                        'Tiba sebelum ibadah (menit)',
                        'Jika tanpa latihan.',
                    )}
                    {numberField(
                        'arrive_minutes_before_rehearsal',
                        'Tiba sebelum latihan (menit)',
                        'Jika ada latihan.',
                    )}
                </div>
                <div className="flex flex-col gap-2">
                    <Label>Ibadah rutin</Label>
                    {services.map((service, index) => (
                        <div
                            key={index}
                            className="flex flex-wrap items-center gap-2"
                        >
                            <Input
                                className="flex-1"
                                value={service.name}
                                aria-label="Nama ibadah"
                                onChange={(e) =>
                                    setService(index, { name: e.target.value })
                                }
                            />
                            <select
                                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                                value={service.weekday}
                                aria-label="Hari"
                                onChange={(e) =>
                                    setService(index, {
                                        weekday: Number(e.target.value),
                                    })
                                }
                            >
                                {weekdays.map((day, i) => (
                                    <option key={day} value={i}>
                                        {day}
                                    </option>
                                ))}
                            </select>
                            <Input
                                type="time"
                                className="w-28"
                                value={service.time}
                                aria-label="Jam"
                                onChange={(e) =>
                                    setService(index, { time: e.target.value })
                                }
                            />
                            <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                aria-label="Hapus ibadah rutin"
                                onClick={() =>
                                    form.setData(
                                        'services',
                                        services.filter((_, i) => i !== index),
                                    )
                                }
                            >
                                <Trash2 />
                            </Button>
                        </div>
                    ))}
                    <Button
                        type="button"
                        variant="outline"
                        className="self-start"
                        onClick={() =>
                            form.setData('services', [
                                ...services,
                                { name: 'Ibadah', weekday: 0, time: '10:00' },
                            ])
                        }
                    >
                        <Plus />
                        Ibadah rutin
                    </Button>
                </div>
                <Button
                    type="submit"
                    className="self-start"
                    disabled={form.processing}
                >
                    Simpan pengaturan
                </Button>
            </form>
        </div>
    );
}

function RejectDialog({ url, onClose }: { url: string; onClose: () => void }) {
    const form = useForm({ note: '' });

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post(url, {
                            preserveScroll: true,
                            onSuccess: onClose,
                        });
                    }}
                    className="flex flex-col gap-4"
                >
                    <DialogHeader>
                        <DialogTitle>Kembalikan jadwal</DialogTitle>
                        <DialogDescription>
                            Tulis apa yang perlu diperbaiki. Persetujuan yang
                            sudah ada akan diulang.
                        </DialogDescription>
                    </DialogHeader>
                    <textarea
                        rows={3}
                        aria-label="Catatan"
                        value={form.data.note}
                        onChange={(e) => form.setData('note', e.target.value)}
                        className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                    />
                    <InputError message={form.errors.note} />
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
                            variant="destructive"
                            disabled={form.processing}
                        >
                            Kembalikan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
