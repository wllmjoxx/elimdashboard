import { Head, router, useForm } from '@inertiajs/react';
import { CalendarOff, Check, Inbox, X } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressSteps } from '@/modules/schedules/progress';
import type { LeaveRow } from '@/modules/schedules/types';
import { stamp } from '@/modules/schedules/types';

type Props = {
    team: { id: number; name: string };
    pending: LeaveRow[];
    decided: LeaveRow[];
    flash: string | null;
};

/** Izin of a team, for those who may approve it. */
export default function TeamLeaves({ team, pending, decided, flash }: Props) {
    const [tab, setTab] = useState<'pending' | 'decided'>('pending');
    const [rejecting, setRejecting] = useState<LeaveRow | null>(null);
    const url = (leave: LeaveRow) =>
        `/pelayanan/tim/${team.id}/izin/${leave.id}/putuskan`;
    const approve = (leave: LeaveRow) =>
        router.post(
            url(leave),
            { decision: 'approve' },
            { preserveScroll: true },
        );
    const list = tab === 'pending' ? pending : decided;

    return (
        <>
            <Head title={`Izin ${team.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={CalendarOff}
                    title={`Izin ${team.name}`}
                    back={{
                        href: `/pelayanan/tim/${team.id}`,
                        label: team.name,
                    }}
                >
                    <SegmentedTabs
                        tabs={[
                            {
                                key: 'pending',
                                title: `Menunggu (${pending.length})`,
                            },
                            { key: 'decided', title: 'Sudah diputuskan' },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </PageHeader>
                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {list.length === 0 ? (
                    <EmptyState
                        icon={Inbox}
                        title={
                            tab === 'pending'
                                ? 'Tidak ada izin yang menunggu'
                                : 'Belum ada'
                        }
                    />
                ) : (
                    <ul className="grid gap-4 lg:grid-cols-2">
                        {list.map((leave) => (
                            <li
                                key={leave.id}
                                className="flex flex-col gap-4 panel p-5"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium">
                                            {leave.name}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {leave.range}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 gap-1.5">
                                        {leave.isSudden && (
                                            <Badge variant="destructive">
                                                Mendadak
                                            </Badge>
                                        )}
                                        {leave.isLate && !leave.isSudden && (
                                            <Badge variant="outline">
                                                Terlambat
                                            </Badge>
                                        )}
                                    </div>
                                </div>
                                <p className="rounded-md bg-muted px-3 py-2 text-sm">
                                    {leave.reason}
                                </p>
                                {tab === 'decided' && (
                                    <ProgressSteps
                                        steps={[
                                            {
                                                label: 'Diajukan',
                                                state: 'done',
                                                note: stamp(leave.sentAt),
                                            },
                                            leave.status === 'approved'
                                                ? {
                                                      label: 'Disetujui',
                                                      state: 'done',
                                                      note:
                                                          leave.reviewer ??
                                                          undefined,
                                                  }
                                                : {
                                                      label: 'Ditolak',
                                                      state: 'failed',
                                                      note:
                                                          leave.reviewer ??
                                                          undefined,
                                                  },
                                        ]}
                                    />
                                )}
                                {leave.reviewNote && (
                                    <p className="text-sm text-muted-foreground">
                                        Catatan: {leave.reviewNote}
                                    </p>
                                )}
                                {tab === 'pending' && (
                                    <div className="flex justify-end gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={() => setRejecting(leave)}
                                        >
                                            <X />
                                            Tolak
                                        </Button>
                                        <Button onClick={() => approve(leave)}>
                                            <Check />
                                            Setujui
                                        </Button>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {rejecting && (
                <RejectDialog
                    url={url(rejecting)}
                    leave={rejecting}
                    onClose={() => setRejecting(null)}
                />
            )}
        </>
    );
}

TeamLeaves.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};

function RejectDialog({
    url,
    leave,
    onClose,
}: {
    url: string;
    leave: LeaveRow;
    onClose: () => void;
}) {
    const form = useForm({ decision: 'reject', note: '' });

    return (
        <FormDialog
            onClose={onClose}
            title={`Tolak izin ${leave.name}`}
            description="Alasannya dikirim ke petugas."
            onSubmit={() =>
                form.post(url, { preserveScroll: true, onSuccess: onClose })
            }
            processing={form.processing}
            canSubmit={form.data.note.trim() !== ''}
            submitLabel="Tolak"
            submitVariant="destructive"
        >
            <textarea
                rows={3}
                aria-label="Alasan"
                value={form.data.note}
                onChange={(e) => form.setData('note', e.target.value)}
                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
            />
            <InputError message={form.errors.note} />
        </FormDialog>
    );
}
