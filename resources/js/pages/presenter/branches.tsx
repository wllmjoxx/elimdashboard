import { Head, router } from '@inertiajs/react';
import { Check, MonitorPlay, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    ConfirmDialog,
    LevelDialog,
    ReasonDialog,
    rejectUrl,
    RequestDialog,
    revokeUrl,
} from '@/modules/presenter/branch-dialogs';
import type {
    Branch,
    Confirmation,
    HistoryItem,
    Level,
    License,
    Person,
    StaffMember,
    Waiting,
} from '@/modules/presenter/branches';
import { day, moment, remaining } from '@/modules/presenter/format';
import { cell, Table } from '@/modules/presenter/ui';
import { ProgressSteps } from '@/modules/schedules/progress';
import { index as home } from '@/routes/presenter';
import { index, register } from '@/routes/presenter/branches';

type Props = {
    branches: Branch[];
    requests: Waiting[];
    staff: StaffMember[];
    history: HistoryItem[];
    approvers: Person[];
    me: { id: number; level: Level | null };
};

type Dialog =
    | { type: 'request' }
    | { type: 'confirm'; confirmation: Confirmation }
    | { type: 'reject'; request: Waiting }
    | { type: 'revoke'; branch: Branch; license: License }
    | { type: 'level'; person: StaffMember };

const statuses = {
    active: { label: 'Aktif', variant: 'default' },
    expired: { label: 'Habis', variant: 'destructive' },
    license_pending: { label: 'Menunggu persetujuan', variant: 'secondary' },
    branch_pending: {
        label: 'Cabang menunggu persetujuan',
        variant: 'secondary',
    },
} as const;

function BranchStatus({ status }: { status: Branch['status'] }) {
    if (status === 'free' || status === 'unregistered') {
        return (
            <span className="text-muted-foreground">
                {status === 'free' ? 'Belum ada lisensi' : 'Belum didaftarkan'}
            </span>
        );
    }

    return (
        <Badge variant={statuses[status].variant}>
            {statuses[status].label}
        </Badge>
    );
}

function BranchRow({
    branch,
    canRequest,
    open,
}: {
    branch: Branch;
    canRequest: boolean;
    open: (dialog: Dialog) => void;
}) {
    const { license } = branch;
    const [busy, setBusy] = useState(false);

    return (
        <tr>
            <td className={cell}>
                <div className="font-medium">{branch.name}</div>
                <div className="text-muted-foreground">{branch.address}</div>
            </td>
            <td className={`${cell} whitespace-nowrap`}>
                {license?.pc ?? '-'}
            </td>
            <td className={cell}>{license?.pic ?? '-'}</td>
            <td className={cell}>
                <BranchStatus status={branch.status} />
            </td>
            <td className={`${cell} whitespace-nowrap`}>
                {license?.expiresAt ? (
                    <>
                        {day(license.expiresAt)}
                        <div className="text-muted-foreground">
                            {remaining(license.expiresAt)}
                        </div>
                    </>
                ) : (
                    '-'
                )}
            </td>
            <td className={cell}>
                <div className="flex justify-end gap-2">
                    {branch.status === 'unregistered' && canRequest && (
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                                router.post(
                                    register.url(),
                                    { church_id: branch.id },
                                    {
                                        preserveScroll: true,
                                        onStart: () => setBusy(true),
                                        onFinish: () => setBusy(false),
                                    },
                                )
                            }
                        >
                            Ajukan cabang
                        </Button>
                    )}
                    {license?.canRenew && (
                        <Button
                            size="sm"
                            onClick={() =>
                                open({
                                    type: 'confirm',
                                    confirmation: {
                                        action: 'renew',
                                        id: license.id,
                                        title: `Perpanjang ${branch.name}?`,
                                        detail: `${license.pc}, gratis 1 tahun lagi.`,
                                        submitLabel: 'Perpanjang',
                                    },
                                })
                            }
                        >
                            Perpanjang
                        </Button>
                    )}
                    {license?.canChangePic && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                open({
                                    type: 'confirm',
                                    confirmation: {
                                        action: 'pic',
                                        id: license.id,
                                        title: `Ganti PIC ${branch.name}`,
                                        detail: `Sekarang ${license.pic ?? '-'}. PIC baru yang bisa memperpanjang.`,
                                        submitLabel: 'Ganti PIC',
                                        picId: license.picId,
                                    },
                                })
                            }
                        >
                            Ganti PIC
                        </Button>
                    )}
                    {license?.canRevoke && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                                open({ type: 'revoke', branch, license })
                            }
                        >
                            {branch.status === 'license_pending'
                                ? 'Batalkan'
                                : 'Cabut'}
                        </Button>
                    )}
                </div>
            </td>
        </tr>
    );
}

function RequestPanel({
    request,
    open,
}: {
    request: Waiting;
    open: (dialog: Dialog) => void;
}) {
    return (
        <div className="flex flex-col gap-6 panel p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <div className="font-medium">{request.title}</div>
                    <div className="text-sm text-muted-foreground">
                        {request.detail}
                    </div>
                </div>
                {request.canDecide && (
                    <div className="flex gap-2">
                        <Button
                            size="sm"
                            onClick={() =>
                                open({
                                    type: 'confirm',
                                    confirmation: {
                                        action: request.action,
                                        id: request.id,
                                        title: `Setujui ${request.title}?`,
                                        detail: request.detail,
                                        submitLabel: 'Setujui',
                                    },
                                })
                            }
                        >
                            <Check />
                            Setujui
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => open({ type: 'reject', request })}
                        >
                            <X />
                            Tolak
                        </Button>
                    </div>
                )}
                {request.own && (
                    <p className="text-sm text-muted-foreground">
                        Pengajuan Anda harus disetujui orang lain.
                    </p>
                )}
            </div>
            <ProgressSteps
                steps={[
                    {
                        label: 'Diajukan',
                        state: 'done',
                        note: `${request.requester ?? '-'}, ${moment(request.createdAt)}`,
                    },
                    {
                        label: 'Menunggu persetujuan',
                        state: 'current',
                        note: request.waitsFor
                            ? `${request.waitsFor} (PIC)`
                            : 'Penyetuju lain',
                    },
                    { label: 'Disetujui', state: 'todo' },
                ]}
            />
        </div>
    );
}

export default function Branches({
    branches,
    requests,
    staff,
    history,
    approvers,
    me,
}: Props) {
    const [tab, setTab] = useState('branches');
    const [dialog, setDialog] = useState<Dialog | null>(null);
    const close = () => setDialog(null);

    return (
        <>
            <Head title="Lisensi Cabang" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MonitorPlay}
                    title="Lisensi Cabang"
                    description="Lisensi gratis untuk cabang gereja, 1 PC per cabang."
                    actions={
                        me.level && (
                            <Button
                                onClick={() => setDialog({ type: 'request' })}
                            >
                                <Plus />
                                Ajukan lisensi
                            </Button>
                        )
                    }
                />
                <SegmentedTabs
                    value={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'branches', title: 'Cabang' },
                        {
                            key: 'requests',
                            title: `Persetujuan (${requests.length})`,
                        },
                        { key: 'staff', title: 'Penyetuju' },
                        { key: 'history', title: 'Riwayat' },
                    ]}
                />

                {tab === 'branches' &&
                    (branches.length === 0 ? (
                        <EmptyState
                            icon={MonitorPlay}
                            title="Belum ada cabang"
                        />
                    ) : (
                        <Table
                            columns={[
                                'Cabang',
                                'PC',
                                'PIC',
                                'Status',
                                'Berlaku sampai',
                                '',
                            ]}
                        >
                            {branches.map((branch) => (
                                <BranchRow
                                    key={branch.id}
                                    branch={branch}
                                    canRequest={me.level !== null}
                                    open={setDialog}
                                />
                            ))}
                        </Table>
                    ))}

                {tab === 'requests' &&
                    (requests.length === 0 ? (
                        <EmptyState
                            icon={MonitorPlay}
                            title="Tidak ada yang menunggu"
                        />
                    ) : (
                        requests.map((request) => (
                            <RequestPanel
                                key={`${request.action}-${request.id}`}
                                request={request}
                                open={setDialog}
                            />
                        ))
                    ))}

                {tab === 'staff' &&
                    (staff.length === 0 ? (
                        <EmptyState
                            icon={MonitorPlay}
                            title="Belum ada penyetuju"
                            description="Penyetuju pertama diatur lewat server."
                        />
                    ) : (
                        <Table columns={['Nama', 'Level', 'PIC untuk', '']}>
                            {staff.map((person) => (
                                <tr key={person.id}>
                                    <td className={`${cell} font-medium`}>
                                        {person.name}
                                        {person.id === me.id && ' (Anda)'}
                                    </td>
                                    <td className={cell}>
                                        <Badge
                                            variant={
                                                person.level === 'approver'
                                                    ? 'default'
                                                    : 'secondary'
                                            }
                                        >
                                            {person.levelLabel}
                                        </Badge>
                                    </td>
                                    <td className={cell}>
                                        {person.picFor > 0
                                            ? `${person.picFor} cabang`
                                            : '-'}
                                    </td>
                                    <td className={cell}>
                                        <div className="flex justify-end">
                                            {person.waiting ? (
                                                <span className="text-muted-foreground">
                                                    Menunggu persetujuan
                                                </span>
                                            ) : (
                                                me.level === 'approver' && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setDialog({
                                                                type: 'level',
                                                                person,
                                                            })
                                                        }
                                                    >
                                                        Ubah level
                                                    </Button>
                                                )
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    ))}

                {tab === 'history' &&
                    (history.length === 0 ? (
                        <EmptyState
                            icon={MonitorPlay}
                            title="Belum ada riwayat"
                        />
                    ) : (
                        <Table
                            columns={['Waktu', 'Oleh', 'Tindakan', 'Tentang']}
                        >
                            {history.map((item) => (
                                <tr key={item.id}>
                                    <td className={`${cell} whitespace-nowrap`}>
                                        {moment(item.at)}
                                    </td>
                                    <td className={cell}>{item.actor}</td>
                                    <td className={`${cell} font-medium`}>
                                        {item.action}
                                    </td>
                                    <td className={cell}>
                                        {item.about}
                                        {item.reason && (
                                            <div className="text-muted-foreground">
                                                {item.reason}
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    ))}
            </div>

            {dialog?.type === 'request' && (
                <RequestDialog
                    branches={branches}
                    approvers={approvers}
                    me={me.id}
                    onClose={close}
                />
            )}
            {dialog?.type === 'confirm' && (
                <ConfirmDialog
                    confirmation={dialog.confirmation}
                    approvers={approvers}
                    onClose={close}
                />
            )}
            {dialog?.type === 'reject' && (
                <ReasonDialog
                    title={`Tolak ${dialog.request.title}?`}
                    submitLabel="Tolak"
                    url={rejectUrl(dialog.request)}
                    onClose={close}
                />
            )}
            {dialog?.type === 'revoke' && (
                <ReasonDialog
                    title={
                        dialog.branch.status === 'license_pending'
                            ? `Batalkan pengajuan ${dialog.branch.name}?`
                            : `Cabut lisensi ${dialog.branch.name}?`
                    }
                    description={
                        dialog.branch.status === 'license_pending'
                            ? undefined
                            : `Elim Presenter di ${dialog.license.pc} terkunci saat online berikutnya.`
                    }
                    submitLabel={
                        dialog.branch.status === 'license_pending'
                            ? 'Batalkan pengajuan'
                            : 'Cabut'
                    }
                    url={revokeUrl(dialog.license.id)}
                    required
                    onClose={close}
                />
            )}
            {dialog?.type === 'level' && (
                <LevelDialog person={dialog.person} onClose={close} />
            )}
        </>
    );
}

Branches.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: home() },
        { title: 'Lisensi Cabang', href: index() },
    ],
};
