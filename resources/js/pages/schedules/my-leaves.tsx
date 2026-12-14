import { Head, router } from '@inertiajs/react';
import { CalendarOff } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LeaveDialog } from '@/modules/schedules/leave-dialog';
import { ProgressSteps } from '@/modules/schedules/progress';
import { leaveSteps } from '@/modules/schedules/steps';
import type { LeaveRow, TeamOption } from '@/modules/schedules/types';

type Props = {
    leaves: LeaveRow[];
    teams: TeamOption[];
    flash: string | null;
};

/** A servant's izin, newest first, each with its progress. */
export default function MyLeaves({ leaves, teams, flash }: Props) {
    const [requesting, setRequesting] = useState(false);
    const ask = (
        <Button
            onClick={() => setRequesting(true)}
            disabled={teams.length === 0}
        >
            <CalendarOff />
            Ajukan izin
        </Button>
    );

    return (
        <>
            <Head title="Izin" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={CalendarOff}
                    title="Izin"
                    actions={leaves.length > 0 && ask}
                />
                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {leaves.length === 0 ? (
                    <EmptyState
                        icon={CalendarOff}
                        title="Belum ada izin"
                        action={ask}
                    />
                ) : (
                    <ul className="flex flex-col gap-3">
                        {leaves.map((leave) => (
                            <li
                                key={leave.id}
                                className="flex flex-col gap-5 panel p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium">
                                            {leave.range}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {leave.team} · {leave.reason}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {leave.isSudden && (
                                            <Badge variant="outline">
                                                Mendadak
                                            </Badge>
                                        )}
                                        {leave.isLate && !leave.isSudden && (
                                            <Badge variant="outline">
                                                Lewat batas
                                            </Badge>
                                        )}
                                        {leave.status === 'pending' && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    router.post(
                                                        `/pelayanan/jadwal/izin/${leave.id}/batal`,
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                            >
                                                Batalkan
                                            </Button>
                                        )}
                                    </div>
                                </div>
                                <div className="max-w-2xl">
                                    <ProgressSteps steps={leaveSteps(leave)} />
                                </div>
                                {leave.reviewNote && (
                                    <p className="rounded-md bg-muted px-3 py-2 text-sm">
                                        Catatan: {leave.reviewNote}
                                    </p>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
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

MyLeaves.layout = {
    breadcrumbs: [
        { title: 'Izin & Tukar', href: '/pelayanan/jadwal/izin' },
        { title: 'Izin', href: '/pelayanan/jadwal/izin' },
    ],
};
