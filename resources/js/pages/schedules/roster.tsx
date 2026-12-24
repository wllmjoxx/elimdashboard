import { Head, Link, router, useForm } from '@inertiajs/react';
import { FileInput } from '@/components/file-input';
import { SelectField } from '@/components/select-field';
import {
    CalendarDays,
    CircleCheck,
    CalendarPlus,
    ChevronLeft,
    ChevronRight,
    Download,
    FileSpreadsheet,
    MoreHorizontal,
    Pencil,
    Plus,
    Repeat,
    Send,
    Settings2,
    Share2,
    Trash2,
    Upload,
    UserPlus,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { Step } from '@/modules/schedules/progress';
import { ProgressSteps } from '@/modules/schedules/progress';
import {
    EventGrid,
    KomisiPanel,
    PeopleStats,
    WeekGrid,
} from '@/modules/schedules/sheet-views';
import { SegmentedTabs } from '@/components/segmented-tabs';
import type {
    EventRow,
    Need,
    PersonStats,
    PositionRow,
    Preview,
    RosterData,
    Settings,
} from '@/modules/schedules/types';
import { dateLabel, teamUrl, weekdays } from '@/modules/schedules/types';

type Member = {
    userId: number;
    name: string;
    level: string;
    email?: string;
};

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

type Dialog =
    | { type: 'event'; event: EventRow | null }
    | { type: 'assign'; event: EventRow; need: Need }
    | { type: 'import' }
    | { type: 'settings' }
    | { type: 'reject' }
    | null;

function approvalSteps(roster: RosterData): Step[] {
    const { status, approvals } = roster;
    const review = (done: { name: string | null } | null): Step['state'] =>
        done
            ? 'done'
            : status === 'rejected'
              ? 'failed'
              : status === 'submitted'
                ? 'current'
                : 'todo';

    return [
        { label: 'Disusun', state: status === 'draft' ? 'current' : 'done' },
        {
            label: 'Ketua',
            state: review(approvals.leader),
            note: approvals.leader?.name ?? undefined,
        },
        {
            label: 'Koordinator',
            state: review(approvals.coordinator),
            note: approvals.coordinator?.name ?? undefined,
        },
        {
            label: 'Terbit',
            state: status === 'published' ? 'done' : 'todo',
            note: dateLabel(roster.publishOn),
        },
    ];
}

/**
 * A team's month: the services and who serves. Ketua builds it by hand, from
 * the regular services or from Excel, then Ketua and Koordinator approve it.
 */
export default function RosterPage(props: Props) {
    const {
        team,
        roster,
        positions,
        members,
        settings,
        warnings,
        preview,
        flash,
    } = props;
    const [dialog, setDialog] = useState<Dialog>(null);
    const [showPreview, setShowPreview] = useState(preview !== null);
    const [view, setView] = useState<'minggu' | 'acara' | 'daftar'>('minggu');
    const manage = roster.can.manage;
    const month = roster.month;
    const hasEvents = roster.events.length > 0;
    const close = () => setDialog(null);
    const post = (path: string) =>
        router.post(
            teamUrl(team.id, path, month),
            {},
            { preserveScroll: true },
        );
    const remove = (event: EventRow) =>
        window.confirm(`Hapus ${event.name}, ${event.dateLabel}?`) &&
        router.delete(teamUrl(team.id, `/ibadah/${event.id}`), {
            preserveScroll: true,
        });

    return (
        <>
            <Head title={`Jadwal ${team.name} ${roster.label}`} />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    back={{
                        href: `/pelayanan/tim/${team.id}`,
                        label: team.name,
                    }}
                    icon={CalendarDays}
                    title={`Jadwal ${team.name}`}
                    description={`Batas izin ${dateLabel(roster.leaveDeadline)}`}
                    actions={
                        <>
                            <div className="flex items-center gap-1 rounded-md bg-card p-1 shadow-(--panel-shadow)">
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    className="size-8"
                                    aria-label="Bulan sebelumnya"
                                    onClick={() =>
                                        router.get(
                                            teamUrl(
                                                team.id,
                                                '',
                                                roster.previous,
                                            ),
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
                            {hasEvents && (
                                <ShareButton
                                    url={teamUrl(
                                        team.id,
                                        '/gambar',
                                        roster.month,
                                    )}
                                    fileName={`jadwal-${team.name}-${roster.month}.jpg`}
                                    title={`Jadwal ${team.name} ${roster.label}`}
                                />
                            )}
                            {manage && (
                                <>
                                    <Button variant="outline" asChild>
                                        <Link
                                            href={`/pelayanan/tim/${team.id}/izin`}
                                        >
                                            Izin tim
                                        </Link>
                                    </Button>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                className="size-10"
                                                aria-label="Lainnya"
                                            >
                                                <MoreHorizontal />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                            {/* Empty month: the Excel card is already on screen. */}
                                            {hasEvents && (
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        setDialog({
                                                            type: 'import',
                                                        })
                                                    }
                                                >
                                                    <FileSpreadsheet />
                                                    Impor dari Excel
                                                </DropdownMenuItem>
                                            )}
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    setDialog({
                                                        type: 'settings',
                                                    })
                                                }
                                            >
                                                <Settings2 />
                                                Pengaturan jadwal
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                    {hasEvents && (
                                        <Button
                                            onClick={() =>
                                                setDialog({
                                                    type: 'event',
                                                    event: null,
                                                })
                                            }
                                        >
                                            <Plus />
                                            Tambah ibadah
                                        </Button>
                                    )}
                                </>
                            )}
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
                {warnings.length > 0 && (
                    <div className="rounded-xl border border-border bg-muted px-4 py-3 text-sm">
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

                {hasEvents && (
                    <section className="flex flex-col gap-4 panel p-5">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
                            <div className="flex-1">
                                <ProgressSteps steps={approvalSteps(roster)} />
                            </div>
                            <div className="flex flex-wrap gap-2 lg:justify-end">
                                {roster.can.submit && (
                                    <Button onClick={() => post('/kirim')}>
                                        {roster.can.submitPublishes ? (
                                            <CircleCheck />
                                        ) : (
                                            <Send />
                                        )}
                                        {roster.can.submitPublishes
                                            ? 'Setujui & terbitkan'
                                            : 'Kirim untuk disetujui'}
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
                                        onClick={() =>
                                            setDialog({ type: 'reject' })
                                        }
                                    >
                                        Kembalikan
                                    </Button>
                                )}
                            </div>
                        </div>
                        {roster.rejectionNote && (
                            <p className="rounded-md bg-muted px-3 py-2 text-sm">
                                Perlu diperbaiki: {roster.rejectionNote}
                            </p>
                        )}
                    </section>
                )}

                {!hasEvents &&
                    (manage ? (
                        <section className="flex flex-col items-center gap-6 panel px-6 py-10 text-center">
                            <div className="space-y-1">
                                <p className="text-lg font-medium">
                                    Jadwal {roster.label} belum dibuat
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Pilih cara membuatnya.
                                </p>
                            </div>
                            <div className="grid w-full max-w-3xl gap-3 sm:grid-cols-3">
                                <Choice
                                    icon={Repeat}
                                    title="Ibadah rutin"
                                    text={
                                        settings.services.length > 0
                                            ? `${settings.services.length} ibadah tiap minggu`
                                            : 'Atur dulu ibadah rutinnya'
                                    }
                                    onClick={() =>
                                        settings.services.length > 0
                                            ? post('/buat')
                                            : setDialog({ type: 'settings' })
                                    }
                                />
                                <Choice
                                    icon={CalendarPlus}
                                    title="Manual"
                                    text="Tambah satu per satu"
                                    onClick={() =>
                                        setDialog({
                                            type: 'event',
                                            event: null,
                                        })
                                    }
                                />
                                <Choice
                                    icon={FileSpreadsheet}
                                    title="Excel"
                                    text="Isi template, lalu unggah"
                                    onClick={() =>
                                        setDialog({ type: 'import' })
                                    }
                                />
                            </div>
                        </section>
                    ) : (
                        <EmptyState
                            icon={CalendarDays}
                            title={`Jadwal ${roster.label} belum dibuat`}
                        />
                    ))}

                {hasEvents && (
                    <SegmentedTabs
                        tabs={[
                            { key: 'minggu', title: 'Per minggu' },
                            { key: 'acara', title: 'Acara khusus' },
                            { key: 'daftar', title: 'Daftar' },
                        ]}
                        value={view}
                        onChange={setView}
                    />
                )}

                {hasEvents && view === 'minggu' && (
                    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                        <WeekGrid
                            roster={roster}
                            positions={positions}
                            serviceOrder={settings.services.map((s) => s.name)}
                            onCell={
                                manage
                                    ? (event, need) =>
                                          setDialog({
                                              type: 'assign',
                                              event,
                                              need,
                                          })
                                    : undefined
                            }
                        />
                        <KomisiPanel
                            roster={roster}
                            onOpen={
                                manage
                                    ? (event) =>
                                          setDialog({ type: 'event', event })
                                    : undefined
                            }
                        />
                    </div>
                )}

                {hasEvents && view === 'acara' && (
                    <EventGrid
                        roster={roster}
                        events={roster.events.filter((e) => !e.regular)}
                        positions={positions}
                        onCell={
                            manage
                                ? (event, need) =>
                                      setDialog({ type: 'assign', event, need })
                                : undefined
                        }
                        onEdit={
                            manage
                                ? (event) => setDialog({ type: 'event', event })
                                : undefined
                        }
                    />
                )}

                {hasEvents && view !== 'daftar' && (
                    <PeopleStats roster={roster} />
                )}

                {view === 'daftar' &&
                    roster.events.map((event) => (
                        <article
                            key={event.id}
                            className="overflow-hidden panel p-0"
                        >
                            <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                                <div>
                                    <p className="text-xs text-muted-foreground">
                                        {event.dateLabel}
                                    </p>
                                    <p className="text-lg font-medium">
                                        {event.name}
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge variant="secondary">
                                        Mulai {event.startsAt}
                                    </Badge>
                                    {event.rehearsalAt && (
                                        <Badge variant="secondary">
                                            Latihan {event.rehearsalAt}
                                        </Badge>
                                    )}
                                    <Badge variant="outline">
                                        Tiba {event.arriveBy}
                                    </Badge>
                                    {manage && (
                                        <div className="ml-1 flex">
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                aria-label={`Ubah ${event.name}`}
                                                onClick={() =>
                                                    setDialog({
                                                        type: 'event',
                                                        event,
                                                    })
                                                }
                                            >
                                                <Pencil />
                                            </Button>
                                            <Button
                                                size="icon"
                                                variant="ghost"
                                                aria-label={`Hapus ${event.name}`}
                                                onClick={() => remove(event)}
                                            >
                                                <Trash2 />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </header>
                            {event.needs.length === 0 ? (
                                <p className="px-5 py-4 text-sm text-muted-foreground">
                                    Belum ada posisi.{' '}
                                    {manage && (
                                        <button
                                            type="button"
                                            className="font-medium text-primary hover:underline"
                                            onClick={() =>
                                                setDialog({
                                                    type: 'event',
                                                    event,
                                                })
                                            }
                                        >
                                            Atur posisi
                                        </button>
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {event.needs.map((need) => {
                                        const filled = need.people.filter(
                                            (p) => p.status === 'assigned',
                                        ).length;

                                        return (
                                            <li
                                                key={need.positionId}
                                                className="flex flex-wrap items-center gap-3 px-5 py-3"
                                            >
                                                <div className="w-44">
                                                    <p className="font-medium">
                                                        {need.position}
                                                    </p>
                                                    <p
                                                        className={cn(
                                                            'text-xs',
                                                            filled < need.needed
                                                                ? 'font-medium text-foreground'
                                                                : 'text-muted-foreground',
                                                        )}
                                                    >
                                                        {filled}/{need.needed}{' '}
                                                        orang
                                                    </p>
                                                </div>
                                                <div className="flex flex-1 flex-wrap gap-1.5">
                                                    {need.people.map(
                                                        (person) => (
                                                            <Badge
                                                                key={
                                                                    person.assignmentId
                                                                }
                                                                variant={
                                                                    person.status ===
                                                                    'assigned'
                                                                        ? 'secondary'
                                                                        : 'outline'
                                                                }
                                                            >
                                                                {person.name}
                                                                {person.status !==
                                                                    'assigned' &&
                                                                    ` (${person.statusLabel})`}
                                                                {person.viaSwap &&
                                                                    ' ⇄'}
                                                            </Badge>
                                                        ),
                                                    )}
                                                    {need.people.length ===
                                                        0 && (
                                                        <span className="text-sm text-muted-foreground">
                                                            Belum diisi
                                                        </span>
                                                    )}
                                                </div>
                                                {manage && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setDialog({
                                                                type: 'assign',
                                                                event,
                                                                need,
                                                            })
                                                        }
                                                    >
                                                        <UserPlus />
                                                        Pilih petugas
                                                    </Button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </article>
                    ))}
            </div>

            {dialog?.type === 'event' && (
                <EventDialog
                    teamId={team.id}
                    month={month}
                    event={dialog.event}
                    positions={positions}
                    onClose={close}
                />
            )}
            {dialog?.type === 'assign' && (
                <AssignDialog
                    teamId={team.id}
                    event={dialog.event}
                    need={dialog.need}
                    members={members}
                    stats={roster.people}
                    onClose={close}
                />
            )}
            {dialog?.type === 'import' && (
                <ImportDialog
                    teamId={team.id}
                    month={month}
                    label={roster.label}
                    onClose={close}
                    onUploaded={() => {
                        close();
                        setShowPreview(true);
                    }}
                />
            )}
            {preview && showPreview && (
                <PreviewDialog
                    teamId={team.id}
                    month={month}
                    preview={preview}
                    members={members}
                    onClose={() => setShowPreview(false)}
                />
            )}
            {dialog?.type === 'settings' && (
                <SettingsDialog
                    teamId={team.id}
                    settings={settings}
                    positions={positions}
                    onClose={close}
                />
            )}
            {dialog?.type === 'reject' && (
                <RejectDialog
                    url={teamUrl(team.id, '/kembalikan', month)}
                    onClose={close}
                />
            )}
        </>
    );
}

RosterPage.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};

function Choice({
    icon: Icon,
    title,
    text,
    onClick,
}: {
    icon: LucideIcon;
    title: string;
    text: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-4 py-5 transition-colors hover:border-primary hover:bg-accent"
        >
            <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground">
                <Icon className="size-5" />
            </span>
            <span className="font-medium">{title}</span>
            <span className="text-xs text-muted-foreground">{text}</span>
        </button>
    );
}

function EventDialog({
    teamId,
    month,
    event,
    positions,
    onClose,
}: {
    teamId: number;
    month: string;
    event: EventRow | null;
    positions: PositionRow[];
    onClose: () => void;
}) {
    const form = useForm({
        name: event?.name ?? 'Ibadah',
        date: event?.date ?? `${month}-01`,
        starts_at: event?.startsAt ?? '08:00',
        rehearsal_at: event?.rehearsalAt ?? '',
        arrive_by: event?.arriveBy ?? '',
        notes: event?.notes ?? '',
        venue: event?.venue ?? '',
        rehearsal_notes: event?.rehearsalNotes ?? '',
        songs: event?.songs ?? '',
        needs: Object.fromEntries(
            positions.map((p) => [
                p.id,
                event
                    ? (event.needs.find((n) => n.positionId === p.id)?.needed ??
                      0)
                    : p.defaultSlots,
            ]),
        ) as Record<number, number>,
    });
    const [newPosition, setNewPosition] = useState('');
    const needed = (p: PositionRow) =>
        form.data.needs[p.id] ?? (event ? 0 : p.defaultSlots);

    const submit = () => {
        form.transform((data) => ({
            ...data,
            needs: positions.map((p) => ({
                position_id: p.id,
                needed: needed(p),
            })),
        }));
        const options = { preserveScroll: true, onSuccess: onClose };

        if (event) {
            form.put(teamUrl(teamId, `/ibadah/${event.id}`), options);
        } else {
            form.post(teamUrl(teamId, '/ibadah', month), options);
        }
    };

    const addPosition = () =>
        newPosition.trim() &&
        router.post(
            `/pelayanan/tim/${teamId}/jadwal/posisi`,
            {
                name: newPosition.trim(),
                default_slots: 1,
                sort: positions.length,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => setNewPosition(''),
            },
        );

    const removePosition = (p: PositionRow) =>
        window.confirm(`Hapus posisi ${p.name} dari semua ibadah?`) &&
        router.delete(`/pelayanan/tim/${teamId}/jadwal/posisi/${p.id}`, {
            preserveScroll: true,
            preserveState: true,
        });

    const time = (
        key: 'starts_at' | 'rehearsal_at' | 'arrive_by',
        label: string,
    ) => (
        <div className="grid gap-2">
            <Label htmlFor={`ev-${key}`}>{label}</Label>
            <Input
                id={`ev-${key}`}
                type="time"
                value={form.data[key]}
                onChange={(e) => form.setData(key, e.target.value)}
            />
        </div>
    );

    return (
        <FormDialog
            onClose={onClose}
            title={event ? `Ubah ${event.name}` : 'Tambah ibadah'}
            onSubmit={submit}
            processing={form.processing}
            size="lg"
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                    <Label htmlFor="ev-name">Nama</Label>
                    <Input
                        id="ev-name"
                        value={form.data.name}
                        onChange={(e) => form.setData('name', e.target.value)}
                    />
                    <InputError message={form.errors.name} />
                </div>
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
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
                {time('starts_at', 'Mulai')}
                {time('rehearsal_at', 'Latihan')}
                {time('arrive_by', 'Harus tiba')}
            </div>
            <p className="-mt-2 text-xs text-muted-foreground">
                Kosongkan jam tiba agar dihitung otomatis.
            </p>

            <details
                className="group rounded-lg border px-3 py-2"
                open={Boolean(
                    event?.venue ||
                    event?.rehearsalNotes ||
                    event?.songs ||
                    event?.notes,
                )}
            >
                <summary className="cursor-pointer text-sm font-medium">
                    Detail acara (opsional)
                </summary>
                <p className="mt-1 text-xs text-muted-foreground">
                    Untuk acara khusus: tampil di tab Acara khusus.
                </p>
                <div className="mt-3 grid gap-3">
                    <div className="grid gap-2">
                        <Label htmlFor="ev-venue">Tempat ibadah</Label>
                        <Input
                            id="ev-venue"
                            placeholder="R. Ibadah Utama (Aula Spoude)"
                            value={form.data.venue}
                            onChange={(e) =>
                                form.setData('venue', e.target.value)
                            }
                        />
                        <InputError message={form.errors.venue} />
                    </div>
                    {(
                        [
                            [
                                'rehearsal_notes',
                                'Jadwal latihan',
                                '1. Sabtu 12 Des, 09.00\n2. Minggu 13 Des, 11.00 (GR)',
                            ],
                            ['songs', 'Daftar lagu', 'Satu lagu per baris'],
                            [
                                'notes',
                                'Catatan',
                                'Ibadah mulai 17.00, standby 12.00',
                            ],
                        ] as const
                    ).map(([key, label, placeholder]) => (
                        <div key={key} className="grid gap-2">
                            <Label htmlFor={`ev-${key}`}>{label}</Label>
                            <textarea
                                id={`ev-${key}`}
                                rows={3}
                                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                placeholder={placeholder}
                                value={form.data[key]}
                                onChange={(e) =>
                                    form.setData(key, e.target.value)
                                }
                            />
                            <InputError message={form.errors[key]} />
                        </div>
                    ))}
                </div>
            </details>

            <div className="flex flex-col gap-2 border-t pt-4">
                <Label>Petugas per posisi</Label>
                {positions.length > 0 && (
                    <ul className="flex flex-col divide-y rounded-md border">
                        {positions.map((p) => (
                            <li
                                key={p.id}
                                className="flex items-center gap-3 px-3 py-2"
                            >
                                <span className="flex-1 text-sm">{p.name}</span>
                                <Input
                                    type="number"
                                    min={0}
                                    max={50}
                                    aria-label={`Jumlah ${p.name}`}
                                    className="h-9 w-20"
                                    value={needed(p)}
                                    onChange={(e) =>
                                        form.setData('needs', {
                                            ...form.data.needs,
                                            [p.id]: Number(e.target.value),
                                        })
                                    }
                                />
                                <span className="w-10 text-xs text-muted-foreground">
                                    orang
                                </span>
                                <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    aria-label={`Hapus posisi ${p.name}`}
                                    onClick={() => removePosition(p)}
                                >
                                    <Trash2 />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
                <div className="flex gap-2">
                    <Input
                        placeholder="Posisi baru, mis. Kamera"
                        aria-label="Posisi baru"
                        value={newPosition}
                        onChange={(e) => setNewPosition(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                addPosition();
                            }
                        }}
                    />
                    <Button
                        type="button"
                        variant="outline"
                        onClick={addPosition}
                        disabled={!newPosition.trim()}
                    >
                        <Plus />
                        Tambah
                    </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                    Isi 0 jika posisi tidak dipakai di ibadah ini.
                </p>
            </div>
        </FormDialog>
    );
}

function ImportDialog({
    teamId,
    month,
    label,
    onClose,
    onUploaded,
}: {
    teamId: number;
    month: string;
    label: string;
    onClose: () => void;
    onUploaded: () => void;
}) {
    const form = useForm<{ file: File | null }>({ file: null });

    return (
        <FormDialog
            onClose={onClose}
            title="Impor dari Excel"
            onSubmit={() =>
                form.post(teamUrl(teamId, '/unggah', month), {
                    preserveScroll: true,
                    forceFormData: true,
                    onSuccess: onUploaded,
                })
            }
            processing={form.processing}
            canSubmit={form.data.file !== null}
            submitLabel={
                <>
                    <Upload />
                    Unggah
                </>
            }
        >
            <ol className="flex flex-col gap-5 text-sm">
                <li className="flex flex-col gap-2">
                    <span className="font-medium">
                        1. Unduh template {label}
                    </span>
                    <span className="text-muted-foreground">
                        Isi email petugas di setiap baris.
                    </span>
                    <Button variant="outline" asChild className="self-start">
                        <a href={teamUrl(teamId, '/template', month)}>
                            <Download />
                            Unduh template
                        </a>
                    </Button>
                </li>
                <li className="flex flex-col gap-2">
                    <span className="font-medium">2. Unggah berkasnya</span>
                    <FileInput
                        accept=".xlsx"
                        aria-label="Berkas Excel"
                        onChange={(e) =>
                            form.setData('file', e.target.files?.[0] ?? null)
                        }
                    />
                    <InputError message={form.errors.file} />
                </li>
            </ol>
        </FormDialog>
    );
}

/**
 * "Bagikan": the month as a JPG made on the server (its look changes every
 * month). On a phone it opens the share sheet (WhatsApp group and so on);
 * elsewhere the file is downloaded.
 */
function ShareButton({
    url,
    fileName,
    title,
}: {
    url: string;
    fileName: string;
    title: string;
}) {
    const [busy, setBusy] = useState(false);

    const share = async () => {
        setBusy(true);

        try {
            const response = await fetch(url, { credentials: 'same-origin' });

            if (!response.ok) {
                throw new Error();
            }

            const file = new File([await response.blob()], fileName, {
                type: 'image/jpeg',
            });

            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], title }).catch(() => {
                    // Closed without sharing.
                });

                return;
            }

            const link = document.createElement('a');
            link.href = URL.createObjectURL(file);
            link.download = fileName;
            link.click();
            window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
        } catch {
            toast.error('Gambar jadwal gagal dibuat. Coba lagi.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Button variant="outline" onClick={() => void share()} disabled={busy}>
            <Share2 />
            {busy ? 'Membuat gambar…' : 'Bagikan'}
        </Button>
    );
}

function PreviewDialog({
    teamId,
    month,
    preview,
    members,
    onClose,
}: {
    teamId: number;
    month: string;
    preview: Preview;
    members: Member[];
    onClose: () => void;
}) {
    const [saving, setSaving] = useState(false);
    const [checking, setChecking] = useState(false);
    const [edited, setEdited] = useState(false);
    const fromPreview = () =>
        Object.fromEntries(
            preview.rows.map((row) => [
                row.line,
                row.people.map((person) => person.email),
            ]),
        ) as Record<number, string[]>;
    const [draft, setDraft] = useState(fromPreview);
    const timer = useRef<number | undefined>(undefined);

    // A new check from the server replaces the local edits.
    useEffect(() => {
        setDraft(fromPreview());
        setEdited(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [preview]);

    const byEmail = new Map(
        members
            .filter((member) => member.email)
            .map((member) => [member.email!.toLowerCase(), member]),
    );

    // Each edit is checked again on the server (same rules as the file),
    // a moment after the last change.
    const change = (line: number, emails: string[]) => {
        const next = { ...draft, [line]: emails };
        setDraft(next);
        setEdited(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => {
            setChecking(true);
            router.post(
                teamUrl(teamId, '/unggah/periksa', month),
                {
                    rows: preview.rows.map((row) => ({
                        line: row.line,
                        code: row.code,
                        emails: next[row.line] ?? [],
                    })),
                },
                {
                    preserveScroll: true,
                    preserveState: true,
                    onFinish: () => setChecking(false),
                },
            );
        }, 700);
    };

    const status = checking || edited ? 'Memeriksa ulang…' : null;

    return (
        <FormDialog
            onClose={onClose}
            title="Periksa sebelum disimpan"
            description={
                status ??
                `${preview.rows.length} baris · ${preview.errors} salah · ${preview.warnings} peringatan. Nama bisa diubah langsung di sini.`
            }
            onSubmit={() => {
                setSaving(true);
                router.post(
                    teamUrl(teamId, '/unggah/simpan', month),
                    { token: preview.token },
                    {
                        preserveScroll: true,
                        onSuccess: onClose,
                        onFinish: () => setSaving(false),
                    },
                );
            }}
            processing={saving}
            canSubmit={Boolean(preview.token) && !edited && !checking}
            submitLabel="Simpan ke jadwal"
            footer={
                !preview.token &&
                !edited &&
                'Perbaiki baris yang merah di sini, atau perbaiki berkasnya lalu unggah ulang.'
            }
            size="xl"
        >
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
                        {preview.rows.map((row) => {
                            const emails = draft[row.line] ?? [];
                            const room =
                                row.needed == null ||
                                emails.length < row.needed;
                            const options = members
                                .filter(
                                    (member) =>
                                        member.email &&
                                        !emails.includes(
                                            member.email.toLowerCase(),
                                        ),
                                )
                                .map((member) => ({
                                    value: member.email!.toLowerCase(),
                                    label: member.name,
                                }));

                            return (
                                <tr
                                    key={row.line}
                                    className={cn(
                                        'align-top',
                                        row.errors.length > 0 &&
                                            'bg-destructive/5',
                                    )}
                                >
                                    <td className="px-3 py-2">{row.line}</td>
                                    <td className="px-3 py-2">
                                        {row.event ?? row.code}
                                    </td>
                                    <td className="px-3 py-2">
                                        {row.position}
                                        {row.needed != null && (
                                            <span className="block text-xs text-muted-foreground">
                                                butuh {row.needed}
                                            </span>
                                        )}
                                    </td>
                                    <td className="min-w-56 px-3 py-2">
                                        {row.event !== null && (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {emails.map((email) => {
                                                    const person =
                                                        row.people.find(
                                                            (p) =>
                                                                p.email ===
                                                                email,
                                                        );
                                                    const name =
                                                        person?.name ??
                                                        byEmail.get(email)
                                                            ?.name ??
                                                        email;

                                                    return (
                                                        <span
                                                            key={email}
                                                            title={email}
                                                            className={cn(
                                                                'inline-flex items-center gap-1 rounded-full py-0.5 pr-1 pl-2.5 text-xs font-medium',
                                                                person?.status ===
                                                                    'error'
                                                                    ? 'bg-destructive/15 text-destructive'
                                                                    : person?.status ===
                                                                        'warning'
                                                                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                                                      : 'bg-foreground/[0.07]',
                                                            )}
                                                        >
                                                            {name}
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    change(
                                                                        row.line,
                                                                        emails.filter(
                                                                            (
                                                                                e,
                                                                            ) =>
                                                                                e !==
                                                                                email,
                                                                        ),
                                                                    )
                                                                }
                                                                className="grid size-4 place-items-center rounded-full hover:bg-foreground/15"
                                                                aria-label={`Hapus ${name}`}
                                                            >
                                                                <X className="size-3" />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                                {room && options.length > 0 && (
                                                    <SelectField
                                                        size="sm"
                                                        className="h-7 w-36 rounded-full text-xs"
                                                        value=""
                                                        placeholder="+ Tambah"
                                                        aria-label={`Tambah petugas ${row.position ?? ''}`}
                                                        options={options}
                                                        onChange={(value) =>
                                                            value &&
                                                            change(row.line, [
                                                                ...emails,
                                                                value,
                                                            ])
                                                        }
                                                    />
                                                )}
                                                {emails.length === 0 &&
                                                    !room && (
                                                        <span className="text-muted-foreground">
                                                            -
                                                        </span>
                                                    )}
                                            </div>
                                        )}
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
                                                className="text-foreground"
                                            >
                                                {w}
                                            </p>
                                        ))}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </FormDialog>
    );
}

function AssignDialog({
    teamId,
    event,
    need,
    members,
    stats,
    onClose,
}: {
    teamId: number;
    event: EventRow;
    need: Need;
    members: Member[];
    /** Counters, to see who already serves that week. */
    stats: PersonStats[];
    onClose: () => void;
}) {
    const already = new Set(
        need.people.filter((p) => p.status === 'assigned').map((p) => p.userId),
    );
    const info = (userId: number) => {
        const person = stats.find((p) => p.userId === userId);
        // This post's own people are counted in already; leave them out.
        const week =
            (person?.weeks[event.week] ?? 0) - (already.has(userId) ? 1 : 0);
        const top = person?.topPositions[0];

        return { week, top };
    };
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
            description={`${event.dateLabel} · ${chosen.length} dari ${need.needed} dipilih`}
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
                        {(() => {
                            const { week, top } = info(member.userId);

                            return (
                                <span className="ml-auto flex shrink-0 gap-1.5 text-xs">
                                    {top && (
                                        <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                                            Sering: {top.position}
                                        </span>
                                    )}
                                    <span
                                        className={cn(
                                            'rounded-full px-2 py-0.5 tabular-nums',
                                            week >= 1
                                                ? 'bg-flame/15 font-medium text-flame-strong'
                                                : 'text-muted-foreground',
                                        )}
                                    >
                                        {week}× minggu ini
                                    </span>
                                </span>
                            );
                        })()}
                    </label>
                ))}
            </div>
            <InputError message={errors ?? undefined} />
        </FormDialog>
    );
}

function SettingsDialog({
    teamId,
    settings,
    positions,
    onClose,
}: {
    teamId: number;
    settings: Settings;
    positions: PositionRow[];
    onClose: () => void;
}) {
    const form = useForm<Settings>(settings);

    const save = () =>
        form.put(`/pelayanan/tim/${teamId}/jadwal/pengaturan`, {
            preserveScroll: true,
            onSuccess: onClose,
        });

    const services = form.data.services;
    // A service without its own list uses every position's default.
    const postCount = (service: Settings['services'][number], p: PositionRow) =>
        service.positions?.[String(p.id)] ?? p.defaultSlots;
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
                <p className="-mt-1 text-xs text-muted-foreground">
                    Tiap ibadah punya pos pelayanannya sendiri (mis. Sore lebih
                    sedikit). Template Excel dan &ldquo;Ibadah rutin&rdquo;
                    diisi dari sini.
                </p>
                {services.map((service, index) => (
                    <div
                        key={index}
                        className="flex flex-col gap-2 rounded-lg border p-3"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <Input
                                className="flex-1"
                                value={service.name}
                                aria-label="Nama ibadah"
                                onChange={(e) =>
                                    setService(index, { name: e.target.value })
                                }
                            />
                            <SelectField
                                className="w-32"
                                value={service.weekday}
                                onChange={(value) =>
                                    setService(index, {
                                        weekday: Number(value),
                                    })
                                }
                                aria-label="Hari"
                                options={weekdays.map((day, i) => ({
                                    value: String(i),
                                    label: day,
                                }))}
                            />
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
                        {positions.length > 0 && (
                            <details>
                                <summary className="cursor-pointer text-sm text-muted-foreground">
                                    Pos pelayanan ·{' '}
                                    {
                                        positions.filter(
                                            (p) => postCount(service, p) > 0,
                                        ).length
                                    }{' '}
                                    dari {positions.length} pos
                                </summary>
                                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                                    {positions.map((p) => (
                                        <li
                                            key={p.id}
                                            className="flex items-center gap-2 text-sm"
                                        >
                                            <span className="flex-1">
                                                {p.name}
                                            </span>
                                            <Input
                                                type="number"
                                                min={0}
                                                max={20}
                                                className="h-8 w-16"
                                                aria-label={`${p.name} di ${service.name}`}
                                                value={postCount(service, p)}
                                                onChange={(e) =>
                                                    setService(index, {
                                                        positions: {
                                                            ...Object.fromEntries(
                                                                positions.map(
                                                                    (q) => [
                                                                        String(
                                                                            q.id,
                                                                        ),
                                                                        postCount(
                                                                            service,
                                                                            q,
                                                                        ),
                                                                    ],
                                                                ),
                                                            ),
                                                            [String(p.id)]:
                                                                Number(
                                                                    e.target
                                                                        .value,
                                                                ),
                                                        },
                                                    })
                                                }
                                            />
                                        </li>
                                    ))}
                                </ul>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    0 = pos ini tidak ada di {service.name}.
                                </p>
                            </details>
                        )}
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
            description="Tulis apa yang perlu diperbaiki."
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
