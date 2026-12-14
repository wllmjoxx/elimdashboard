import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CalendarPlus,
    ChevronLeft,
    ChevronRight,
    Download,
    ListChecks,
    Pencil,
    Plus,
    Send,
    Settings2,
    Trash2,
    Upload,
    UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    title={`Jadwal ${team.name}`}
                    description={`Terbit ${dateLabel(roster.publishOn)} · batas izin tepat waktu ${dateLabel(roster.leaveDeadline)}`}
                    actions={
                        <div className="flex items-center gap-1 rounded-xl border bg-muted p-0.5">
                            <Button
                                size="icon"
                                variant="ghost"
                                className="size-8"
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
                                className="size-8"
                                aria-label="Bulan berikutnya"
                                onClick={() =>
                                    router.get(
                                        teamUrl(team.id, '', roster.next),
                                    )
                                }
                            >
                                <ChevronRight />
                            </Button>
                        </div>
                    }
                >
                    {roster.can.manage && (
                        <SegmentedTabs
                            tabs={[
                                { key: 'jadwal', title: 'Jadwal' },
                                { key: 'excel', title: 'Excel' },
                                {
                                    key: 'pengaturan',
                                    title: 'Posisi & pengaturan',
                                },
                            ]}
                            value={tab}
                            onChange={setTab}
                        />
                    )}
                </PageHeader>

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

                <section className="flex flex-wrap items-center gap-3 panel p-4">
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
                <SectionHeader
                    title={`Ibadah ${roster.label}`}
                    actions={
                        manage &&
                        roster.events.length > 0 && (
                            <Button
                                variant="outline"
                                onClick={() => setEditing('new')}
                            >
                                <Plus />
                                Tambah ibadah
                            </Button>
                        )
                    }
                />
                {roster.events.length === 0 && (
                    <EmptyState
                        icon={CalendarPlus}
                        title="Belum ada ibadah di bulan ini"
                        description={
                            manage
                                ? 'Buat otomatis dari ibadah rutin, atau tambahkan satu per satu.'
                                : undefined
                        }
                        action={
                            manage && (
                                <div className="flex flex-wrap justify-center gap-2">
                                    <Button
                                        onClick={() =>
                                            router.post(
                                                teamUrl(
                                                    team.id,
                                                    '/buat',
                                                    roster.month,
                                                ),
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        Buat dari ibadah rutin
                                    </Button>
                                    <Button
                                        variant="outline"
                                        onClick={() => setEditing('new')}
                                    >
                                        <Plus />
                                        Tambah ibadah
                                    </Button>
                                </div>
                            )
                        }
                    />
                )}
                {roster.events.map((event) => (
                    <article key={event.id} className="panel p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                                <p className="text-xs font-medium text-muted-foreground">
                                    {event.dateLabel}
                                </p>
                                <p className="text-lg font-semibold tracking-tight">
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

            <aside className="flex flex-col gap-3 panel p-5 xl:self-start">
                <h2 className="text-sm font-semibold">Izin bulan ini</h2>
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
        <FormDialog
            onClose={onClose}
            title={`${need.position} · ${event.name}`}
            description={`${event.dateLabel}. Pilih ${need.needed} orang (${chosen.length} dipilih).`}
            onSubmit={save}
        >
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
        </FormDialog>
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

    const submit = () => {
        const options = { preserveScroll: true, onSuccess: onClose };

        if (event) {
            form.put(teamUrl(teamId, `/ibadah/${event.id}`), options);
        } else {
            form.post(teamUrl(teamId, '/ibadah', month), options);
        }
    };

    return (
        <FormDialog
            onClose={onClose}
            title={event ? 'Ubah ibadah' : 'Tambah ibadah'}
            description='Kosongkan "harus tiba" agar dihitung otomatis dari jam latihan atau jam mulai.'
            onSubmit={submit}
            processing={form.processing}
        >
            <div className="grid gap-2">
                <Label htmlFor="ev-name">Nama</Label>
                <Input
                    id="ev-name"
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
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
                        onChange={(e) => form.setData('date', e.target.value)}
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
        </FormDialog>
    );
}

function ExcelTab({ team, roster, preview }: Props) {
    const form = useForm<{ file: File | null }>({ file: null });
    const [uploading, setUploading] = useState(false);

    const upload = () =>
        form.post(teamUrl(team.id, '/unggah', roster.month), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                form.reset();
                setUploading(false);
            },
        });

    const confirm = () =>
        router.post(
            teamUrl(team.id, '/unggah/simpan', roster.month),
            { token: preview?.token },
            { preserveScroll: true },
        );

    return (
        <div className="flex flex-col gap-6">
            <SectionHeader
                title="Isi petugas dari Excel"
                actions={
                    <>
                        <Button asChild variant="outline">
                            <a
                                href={teamUrl(
                                    team.id,
                                    '/template',
                                    roster.month,
                                )}
                            >
                                <Download />
                                Unduh template {roster.label}
                            </a>
                        </Button>
                        <Button onClick={() => setUploading(true)}>
                            <Upload />
                            Unggah Excel
                        </Button>
                    </>
                }
            />
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>
                    Pastikan ibadah dan jumlah orang per posisi sudah benar di
                    tab Jadwal.
                </li>
                <li>Unduh template, isi email petugas di kolom Email.</li>
                <li>Unggah, periksa pratinjau, lalu simpan.</li>
            </ol>

            {uploading && (
                <FormDialog
                    onClose={() => setUploading(false)}
                    title="Unggah Excel"
                    description={`Berkas .xlsx dari template ${roster.label}. Anda akan melihat pratinjau sebelum disimpan.`}
                    onSubmit={upload}
                    processing={form.processing}
                    canSubmit={form.data.file !== null}
                    submitLabel={
                        <>
                            <Upload />
                            Unggah &amp; pratinjau
                        </>
                    }
                >
                    <Input
                        type="file"
                        accept=".xlsx"
                        aria-label="Berkas Excel"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                    />
                    <InputError message={form.errors.file} />
                </FormDialog>
            )}

            {!preview && (
                <EmptyState
                    icon={ListChecks}
                    title="Belum ada berkas diunggah"
                    description="Pratinjau petugas dari Excel muncul di sini sebelum disimpan."
                />
            )}

            {preview && (
                <div className="flex flex-col gap-3">
                    <p className="text-sm">
                        {preview.rows.length} baris · {preview.errors} kesalahan
                        · {preview.warnings} peringatan
                    </p>
                    <div className="overflow-x-auto panel p-0">
                        <table className="w-full text-sm">
                            <thead className="border-b text-left text-xs text-muted-foreground">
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
    const [addingPosition, setAddingPosition] = useState(false);
    const [editingSettings, setEditingSettings] = useState(false);

    const removePosition = (p: PositionRow) =>
        window.confirm(
            `Hapus posisi ${p.name}? Petugasnya di semua jadwal ikut terhapus.`,
        ) &&
        router.delete(`/pelayanan/tim/${team.id}/jadwal/posisi/${p.id}`, {
            preserveScroll: true,
        });

    const summary: [string, string][] = [
        ['Jadwal terbit', `tanggal ${settings.publish_day} bulan sebelumnya`],
        ['Batas izin', `H-${settings.leave_deadline_days} sebelum terbit`],
        ['Izin mendadak', `kurang dari ${settings.sudden_leave_hours} jam`],
        [
            'Tiba sebelum ibadah',
            `${settings.arrive_minutes_before_service} menit`,
        ],
        [
            'Tiba sebelum latihan',
            `${settings.arrive_minutes_before_rehearsal} menit`,
        ],
    ];

    return (
        <div className="grid gap-6 lg:grid-cols-2">
            <section className="flex flex-col gap-4 panel p-5">
                <SectionHeader
                    title="Posisi tugas"
                    actions={
                        positions.length > 0 && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setAddingPosition(true)}
                            >
                                <Plus />
                                Tambah posisi
                            </Button>
                        )
                    }
                />
                {positions.length === 0 ? (
                    <EmptyState
                        icon={UserPlus}
                        title="Belum ada posisi"
                        description="Posisi adalah tugas di ibadah, misalnya Operator Slide atau Kamera."
                        action={
                            <Button onClick={() => setAddingPosition(true)}>
                                <Plus />
                                Tambah posisi
                            </Button>
                        }
                    />
                ) : (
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
                                    onClick={() => removePosition(p)}
                                >
                                    <Trash2 />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <section className="flex flex-col gap-4 panel p-5">
                <SectionHeader
                    title="Pengaturan jadwal"
                    actions={
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingSettings(true)}
                        >
                            <Settings2 />
                            Ubah
                        </Button>
                    }
                />
                <dl className="flex flex-col divide-y text-sm">
                    {summary.map(([label, value]) => (
                        <div
                            key={label}
                            className="flex justify-between gap-4 py-2"
                        >
                            <dt className="text-muted-foreground">{label}</dt>
                            <dd className="text-right font-medium">{value}</dd>
                        </div>
                    ))}
                    <div className="flex justify-between gap-4 py-2">
                        <dt className="text-muted-foreground">Ibadah rutin</dt>
                        <dd className="text-right font-medium">
                            {settings.services.length === 0
                                ? 'Belum ada'
                                : settings.services
                                      .map(
                                          (service) =>
                                              `${service.name} (${weekdays[service.weekday]} ${service.time})`,
                                      )
                                      .join(', ')}
                        </dd>
                    </div>
                </dl>
            </section>

            {addingPosition && (
                <PositionDialog
                    teamId={team.id}
                    sort={positions.length}
                    onClose={() => setAddingPosition(false)}
                />
            )}
            {editingSettings && (
                <SettingsDialog
                    teamId={team.id}
                    settings={settings}
                    onClose={() => setEditingSettings(false)}
                />
            )}
        </div>
    );
}

function PositionDialog({
    teamId,
    sort,
    onClose,
}: {
    teamId: number;
    sort: number;
    onClose: () => void;
}) {
    const form = useForm({ name: '', default_slots: 1, sort });

    return (
        <FormDialog
            onClose={onClose}
            title="Tambah posisi"
            description="Jumlah orang dipakai sebagai kebutuhan awal di setiap ibadah."
            onSubmit={() =>
                form.post(`/pelayanan/tim/${teamId}/jadwal/posisi`, {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
            processing={form.processing}
            size="sm"
        >
            <div className="grid gap-2">
                <Label htmlFor="pos-name">Nama posisi</Label>
                <Input
                    id="pos-name"
                    value={form.data.name}
                    placeholder="mis. Operator Slide"
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-2">
                <Label htmlFor="pos-slots">Jumlah orang</Label>
                <Input
                    id="pos-slots"
                    type="number"
                    min={1}
                    value={form.data.default_slots}
                    onChange={(e) =>
                        form.setData('default_slots', Number(e.target.value))
                    }
                />
                <InputError message={form.errors.default_slots} />
            </div>
        </FormDialog>
    );
}

function SettingsDialog({
    teamId,
    settings,
    onClose,
}: {
    teamId: number;
    settings: Settings;
    onClose: () => void;
}) {
    const form = useForm<Settings>(settings);

    const save = () =>
        form.put(`/pelayanan/tim/${teamId}/jadwal/pengaturan`, {
            preserveScroll: true,
            onSuccess: onClose,
        });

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
        <FormDialog
            onClose={onClose}
            title="Pengaturan jadwal"
            onSubmit={save}
            processing={form.processing}
            submitLabel="Simpan pengaturan"
            size="lg"
        >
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
        </FormDialog>
    );
}

function RejectDialog({ url, onClose }: { url: string; onClose: () => void }) {
    const form = useForm({ note: '' });

    return (
        <FormDialog
            onClose={onClose}
            title="Kembalikan jadwal"
            description="Tulis apa yang perlu diperbaiki. Persetujuan yang sudah ada akan diulang."
            onSubmit={() =>
                form.post(url, { preserveScroll: true, onSuccess: onClose })
            }
            processing={form.processing}
            submitLabel="Kembalikan"
            submitVariant="destructive"
        >
            <textarea
                rows={3}
                aria-label="Catatan"
                value={form.data.note}
                onChange={(e) => form.setData('note', e.target.value)}
                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
            <InputError message={form.errors.note} />
        </FormDialog>
    );
}
