import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    CircleCheck,
    ChevronLeft,
    ChevronRight,
    MoreHorizontal,
    Pencil,
    Plus,
    Send,
    Settings2,
    Share2,
    Trash2,
    UserPlus,
    Undo2,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { showInIsland } from '@/lib/island';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import { SelectField } from '@/components/select-field';
import { DateField, TimeField } from '@/components/date-field';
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
import { DraftReview } from '@/modules/schedules/draft-review';
import { ScheduleFlow } from '@/modules/schedules/flow';
import { KindField, PostsDialog } from '@/modules/schedules/posts-dialog';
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
    Draft,
    RosterData,
    Settings,
} from '@/modules/schedules/types';
import { dateLabel, teamUrl } from '@/modules/schedules/types';
import { ask } from '@/lib/ask';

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
    draft: Draft | null;
    postsReady: boolean;
};

type Dialog =
    | { type: 'event'; event: EventRow | null }
    | { type: 'assign'; event: EventRow; need: Need }
    | { type: 'posts' }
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
        draft,
        postsReady,
    } = props;
    const [dialog, setDialog] = useState<Dialog>(null);
    const [view, setView] = useState<'minggu' | 'acara' | 'daftar'>('minggu');
    const manage = roster.can.manage;
    const month = roster.month;
    const hasEvents = roster.events.length > 0;
    // Being made: the steps are shown until it is sent.
    const making =
        manage && (roster.status === 'draft' || roster.status === 'rejected');
    const { errors } = usePage().props;
    const hasPeople = roster.events.some((event) =>
        event.needs.some((need) => need.people.length > 0),
    );
    // While a draft is open its own cards show the month.
    const grid = hasEvents && draft === null;
    const close = () => setDialog(null);
    const withdraw = async () =>
        (await ask(
            `Tarik jadwal ${roster.label}? Jadwal kembali menjadi draf dan petugasnya diberi tahu.`,
            'Tarik',
        )) && post('/tarik');
    const startDraft = () =>
        router.put(
            teamUrl(team.id, '/draf', month),
            { rows: [] },
            { preserveScroll: true },
        );
    const post = (path: string) =>
        router.post(
            teamUrl(team.id, path, month),
            {},
            { preserveScroll: true },
        );
    const remove = async (event: EventRow) =>
        (await ask(`Hapus ${event.name}, ${event.dateLabel}?`)) &&
        router.delete(teamUrl(team.id, `/ibadah/${event.id}`), {
            preserveScroll: true,
        });

    return (
        <>
            <Head title={`Jadwal ${team.name} ${roster.label}`} />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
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
                                            <DropdownMenuItem
                                                onSelect={() =>
                                                    setDialog({
                                                        type: 'settings',
                                                    })
                                                }
                                            >
                                                <Settings2 />
                                                Aturan jadwal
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

                {errors.roster && (
                    <p
                        role="alert"
                        className="rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                        {errors.roster}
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

                {making && (
                    <>
                        {roster.rejectionNote && (
                            <p className="panel px-5 py-4 text-sm">
                                <span className="font-medium">
                                    Perlu diperbaiki:
                                </span>{' '}
                                {roster.rejectionNote}
                            </p>
                        )}
                        <ScheduleFlow
                            teamId={team.id}
                            roster={roster}
                            members={members.length}
                            services={settings.services}
                            postsReady={postsReady}
                            hasDraft={draft !== null}
                            onPosts={() => setDialog({ type: 'posts' })}
                            send={
                                roster.can.submit &&
                                draft === null &&
                                hasPeople && (
                                    <Button onClick={() => post('/kirim')}>
                                        {roster.can.submitPublishes ? (
                                            <CircleCheck />
                                        ) : (
                                            <Send />
                                        )}
                                        {roster.can.submitPublishes
                                            ? 'Setujui & terbitkan'
                                            : 'Kirim'}
                                    </Button>
                                )
                            }
                        />
                    </>
                )}

                {draft !== null && (
                    <DraftReview
                        teamId={team.id}
                        roster={roster}
                        draft={draft}
                        members={members}
                    />
                )}

                {hasEvents && !making && (
                    <section className="flex flex-col gap-4 panel p-5">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
                            <div className="flex-1">
                                <ProgressSteps steps={approvalSteps(roster)} />
                            </div>
                            <div className="flex flex-wrap gap-2 lg:justify-end">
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
                                {roster.can.withdraw && (
                                    <Button
                                        variant="outline"
                                        onClick={withdraw}
                                    >
                                        <Undo2 />
                                        Tarik jadwal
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

                {!hasEvents && !making && (
                    <EmptyState
                        icon={CalendarDays}
                        title={`Jadwal ${roster.label} belum dibuat`}
                    />
                )}

                {grid && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <SegmentedTabs
                            tabs={[
                                { key: 'minggu', title: 'Per minggu' },
                                { key: 'acara', title: 'Acara khusus' },
                                { key: 'daftar', title: 'Daftar' },
                            ]}
                            value={view}
                            onChange={setView}
                        />
                        {making && (
                            <Button variant="outline" onClick={startDraft}>
                                <Pencil />
                                Isi langsung di sini
                            </Button>
                        )}
                        {manage && !making && (
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline">
                                        <Pencil />
                                        Ubah jadwal
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onSelect={startDraft}>
                                        <Users />
                                        Petugas
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        onSelect={() => setView('daftar')}
                                    >
                                        <CalendarDays />
                                        Ibadah dan jam
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                )}

                {grid && view === 'minggu' && (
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

                {grid && view === 'acara' && (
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

                {grid && view !== 'daftar' && (
                    <PeopleStats
                        label={roster.label}
                        weeks={roster.weeks}
                        people={roster.people}
                    />
                )}

                {grid &&
                    view === 'daftar' &&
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
                                                            Belum diassign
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
            {dialog?.type === 'posts' && (
                <PostsDialog
                    teamId={team.id}
                    month={month}
                    services={settings.services}
                    positions={positions}
                    onClose={close}
                />
            )}
            {dialog?.type === 'settings' && (
                <SettingsDialog
                    teamId={team.id}
                    settings={settings}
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
        kind: event?.regular ? 'raya' : 'komisi',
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

    const removePosition = async (p: PositionRow) =>
        (await ask(`Hapus posisi ${p.name} dari semua ibadah?`)) &&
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
            <TimeField
                id={`ev-${key}`}
                value={form.data[key]}
                onChange={(value) => form.setData(key, value)}
                clearable={key !== 'starts_at'}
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
                    <DateField
                        id="ev-date"
                        value={form.data.date}
                        onChange={(value) => form.setData('date', value)}
                    />
                    <InputError message={form.errors.date} />
                </div>
            </div>
            <KindField
                value={form.data.kind as 'raya' | 'komisi'}
                onChange={(kind) => form.setData('kind', kind)}
            />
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
            showInIsland('Gambar jadwal gagal dibuat. Coba lagi.', 'error');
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

/** "Izin Februari paling lambat 24 Januari." */
function leaveExample(days: number): string {
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    last.setDate(last.getDate() - (days || 0));

    return `Izin ${next.toLocaleDateString('id-ID', { month: 'long' })} paling lambat ${last.toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })}.`;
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
    const { services: _, ...rules } = settings;
    const form = useForm(rules);
    const early = form.data.publish_when === 'previous';

    const save = () =>
        form.put(`/pelayanan/tim/${teamId}/jadwal/pengaturan`, {
            preserveScroll: true,
            onSuccess: onClose,
        });

    const numberField = (
        key: Exclude<keyof Settings, 'services' | 'publish_when'>,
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
            title="Aturan jadwal"
            onSubmit={save}
            processing={form.processing}
            submitLabel="Simpan"
            size="lg"
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid content-start gap-1">
                    <Label htmlFor="publish_when">Jadwal terbit</Label>
                    <SelectField
                        id="publish_when"
                        value={form.data.publish_when}
                        onChange={(value) =>
                            form.setData(
                                'publish_when',
                                value as Settings['publish_when'],
                            )
                        }
                        options={[
                            { value: 'first', label: 'Tanggal 1' },
                            {
                                value: 'first_week',
                                label: 'Minggu pertama (tanggal 1–7)',
                            },
                            { value: 'previous', label: 'Bulan sebelumnya' },
                        ]}
                    />
                    <InputError message={form.errors.publish_when} />
                </div>
                {early &&
                    numberField(
                        'publish_day',
                        'Tanggal terbit',
                        'Di bulan sebelumnya.',
                    )}
                {numberField(
                    'leave_deadline_days',
                    'Batas izin (H-x)',
                    early
                        ? 'Hari sebelum jadwal terbit.'
                        : `Sebelum akhir bulan. ${leaveExample(form.data.leave_deadline_days)}`,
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
