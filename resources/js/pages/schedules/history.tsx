import { Head, router } from '@inertiajs/react';
import { ArrowLeftRight, CalendarOff, Inbox } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LeaveDialog } from '@/modules/schedules/leave-dialog';
import type { Step } from '@/modules/schedules/progress';
import { ProgressSteps } from '@/modules/schedules/progress';
import type { LeaveRow, SwapRow, TeamOption } from '@/modules/schedules/types';
import { stamp } from '@/modules/schedules/types';

type Props = {
    leaves: LeaveRow[];
    outgoing: SwapRow[];
    answered: SwapRow[];
    teams: TeamOption[];
    flash: string | null;
};

type Tab = 'izin' | 'tukar';

function leaveSteps(leave: LeaveRow): Step[] {
    const review: Record<LeaveRow['status'], Step> = {
        pending: {
            label: 'Menunggu',
            state: 'current',
            note: 'Ketua / Koordinator',
        },
        approved: {
            label: 'Disetujui',
            state: 'done',
            note: leave.reviewer ?? stamp(leave.reviewedAt),
        },
        rejected: {
            label: 'Ditolak',
            state: 'failed',
            note: leave.reviewer ?? undefined,
        },
        cancelled: { label: 'Dibatalkan', state: 'failed' },
    };

    return [
        { label: 'Diajukan', state: 'done', note: stamp(leave.sentAt) },
        review[leave.status],
        {
            label: 'Bebas tugas',
            state: leave.status === 'approved' ? 'done' : 'todo',
        },
    ];
}

function swapSteps(swap: SwapRow, mine: boolean): Step[] {
    const who = mine ? swap.to : 'Anda';
    const answer: Record<SwapRow['status'], Step> = {
        pending: {
            label: 'Menunggu',
            state: 'current',
            note: who ?? undefined,
        },
        accepted: { label: 'Diterima', state: 'done', note: who ?? undefined },
        declined: { label: 'Ditolak', state: 'failed', note: who ?? undefined },
        cancelled: { label: 'Dibatalkan', state: 'failed' },
    };

    return [
        { label: 'Diminta', state: 'done', note: stamp(swap.sentAt) },
        answer[swap.status],
        {
            label: 'Jadwal diganti',
            state: swap.status === 'accepted' ? 'done' : 'todo',
        },
    ];
}

/** A servant's izin and tukar jadwal, each with its progress. */
export default function ScheduleHistory({
    leaves,
    outgoing,
    answered,
    teams,
    flash,
}: Props) {
    const [tab, setTab] = useState<Tab>('izin');
    const [requesting, setRequesting] = useState(false);
    const swaps = [
        ...outgoing.map((s) => ({ ...s, mine: true })),
        ...answered.map((s) => ({ ...s, mine: false })),
    ].sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));
    const cancel = (path: string) =>
        router.post(path, {}, { preserveScroll: true });

    return (
        <>
            <Head title="Izin & Tukar" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={ArrowLeftRight}
                    title="Izin & Tukar"
                    actions={
                        <Button
                            onClick={() => setRequesting(true)}
                            disabled={teams.length === 0}
                        >
                            <CalendarOff />
                            Ajukan izin
                        </Button>
                    }
                >
                    <SegmentedTabs
                        tabs={[
                            { key: 'izin', title: `Izin (${leaves.length})` },
                            {
                                key: 'tukar',
                                title: `Tukar jadwal (${swaps.length})`,
                            },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </PageHeader>

                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {tab === 'izin' &&
                    (leaves.length === 0 ? (
                        <EmptyState
                            icon={Inbox}
                            title="Belum ada izin"
                            action={
                                teams.length > 0 && (
                                    <Button onClick={() => setRequesting(true)}>
                                        <CalendarOff />
                                        Ajukan izin
                                    </Button>
                                )
                            }
                        />
                    ) : (
                        <ul className="grid gap-4 lg:grid-cols-2">
                            {leaves.map((leave) => (
                                <li
                                    key={leave.id}
                                    className="flex flex-col gap-4 panel p-5"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-medium">
                                                {leave.range}
                                            </p>
                                            <p className="truncate text-sm text-muted-foreground">
                                                {leave.team} · {leave.reason}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 gap-1.5">
                                            {leave.isSudden && (
                                                <Badge variant="destructive">
                                                    Mendadak
                                                </Badge>
                                            )}
                                            {leave.isLate &&
                                                !leave.isSudden && (
                                                    <Badge variant="outline">
                                                        Terlambat
                                                    </Badge>
                                                )}
                                        </div>
                                    </div>
                                    <ProgressSteps steps={leaveSteps(leave)} />
                                    {leave.reviewNote && (
                                        <p className="rounded-md bg-muted px-3 py-2 text-sm">
                                            Catatan: {leave.reviewNote}
                                        </p>
                                    )}
                                    {leave.status === 'pending' && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="self-end"
                                            onClick={() =>
                                                cancel(
                                                    `/pelayanan/jadwal/izin/${leave.id}/batal`,
                                                )
                                            }
                                        >
                                            Batalkan
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ))}

                {tab === 'tukar' &&
                    (swaps.length === 0 ? (
                        <EmptyState
                            icon={ArrowLeftRight}
                            title="Belum ada tukar jadwal"
                            description="Minta tukar dari tugas Anda di Jadwal Saya."
                        />
                    ) : (
                        <ul className="grid gap-4 lg:grid-cols-2">
                            {swaps.map((swap) => (
                                <li
                                    key={swap.id}
                                    className="flex flex-col gap-4 panel p-5"
                                >
                                    <div className="min-w-0">
                                        <p className="font-medium">
                                            {swap.mine
                                                ? `Ke ${swap.to}`
                                                : `Dari ${swap.from}`}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {swap.duty}
                                        </p>
                                        {swap.exchange && (
                                            <p className="text-sm text-muted-foreground">
                                                Ditukar: {swap.exchange}
                                            </p>
                                        )}
                                    </div>
                                    <ProgressSteps
                                        steps={swapSteps(swap, swap.mine)}
                                    />
                                    {swap.mine && swap.status === 'pending' && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="self-end"
                                            onClick={() =>
                                                cancel(
                                                    `/pelayanan/jadwal/tukar/${swap.id}/batal`,
                                                )
                                            }
                                        >
                                            Batalkan
                                        </Button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    ))}
            </div>

            {requesting && (
                <LeaveDialog
                    teams={teams}
                    onClose={() => setRequesting(false)}
                />
            )}
        </>
    );
}

ScheduleHistory.layout = {
    breadcrumbs: [
        { title: 'Jadwal Saya', href: '/pelayanan/jadwal' },
        { title: 'Izin & Tukar', href: '/pelayanan/jadwal/riwayat' },
    ],
};
