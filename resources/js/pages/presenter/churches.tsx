import { Head, router, useForm } from '@inertiajs/react';
import { Check, MonitorPlay, X } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { day } from '@/modules/presenter/format';
import { cell, Pages, Table } from '@/modules/presenter/ui';
import type { Page } from '@/modules/presenter/ui';
import { index as home } from '@/routes/presenter';
import { index, reject, verify } from '@/routes/presenter/churches';

type Church = {
    id: number;
    name: string;
    address: string | null;
    link: string | null;
    contact: string;
    whatsapp: string;
    note: string | null;
    registeredAt: string;
};

type Props = {
    status: 'pending' | 'verified' | 'rejected';
    statuses: { value: Props['status']; label: string; count: number }[];
    churches: Page<Church>;
    canDecide: boolean;
};

const empty = {
    pending: 'Tidak ada yang menunggu',
    verified: 'Belum ada yang terverifikasi',
    rejected: 'Belum ada yang ditolak',
};

function RejectDialog({
    church,
    onClose,
}: {
    church: Church;
    onClose: () => void;
}) {
    const form = useForm({ reason: '' });

    return (
        <FormDialog
            onClose={onClose}
            size="sm"
            title={`Tolak ${church.name}?`}
            description="Alasannya dikirim ke pelanggan. Trial tetap jalan dan datanya bisa diperbaiki."
            submitLabel="Tolak"
            submitVariant="destructive"
            processing={form.processing}
            onSubmit={() =>
                form.post(reject.url(church.id), {
                    preserveScroll: true,
                    onSuccess: onClose,
                })
            }
        >
            <div className="grid gap-2">
                <Label htmlFor="reason">Alasan</Label>
                <textarea
                    id="reason"
                    rows={3}
                    required
                    maxLength={300}
                    className="w-full px-3 py-2 text-sm"
                    placeholder="Contoh: alamat gereja tidak ditemukan."
                    value={form.data.reason}
                    onChange={(event) =>
                        form.setData('reason', event.target.value)
                    }
                />
                <InputError message={form.errors.reason} />
            </div>
        </FormDialog>
    );
}

export default function Churches({
    status,
    statuses,
    churches,
    canDecide,
}: Props) {
    const [rejecting, setRejecting] = useState<Church | null>(null);
    const [busy, setBusy] = useState(false);
    const waiting = status === 'pending' && canDecide;

    return (
        <>
            <Head title="Verifikasi Gereja" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MonitorPlay}
                    title="Verifikasi Gereja"
                    description="Harga Gereja berlaku setelah diverifikasi. Trial tetap jalan selama menunggu."
                />
                <SegmentedTabs
                    value={status}
                    onChange={(next) =>
                        router.get(
                            index.url(),
                            { status: next },
                            { preserveScroll: true, replace: true },
                        )
                    }
                    tabs={statuses.map((item) => ({
                        key: item.value,
                        title: `${item.label} (${item.count})`,
                    }))}
                />
                {churches.data.length === 0 ? (
                    <EmptyState icon={MonitorPlay} title={empty[status]} />
                ) : (
                    <Table
                        columns={[
                            'Gereja',
                            'Link',
                            'PIC',
                            'Mendaftar',
                            ...(status === 'rejected' ? ['Alasan'] : []),
                            ...(waiting ? [''] : []),
                        ]}
                    >
                        {churches.data.map((church) => (
                            <tr key={church.id}>
                                <td className={cell}>
                                    <div className="font-medium">
                                        {church.name}
                                    </div>
                                    <div className="text-muted-foreground">
                                        {church.address}
                                    </div>
                                </td>
                                <td className={cell}>
                                    {church.link ? (
                                        <a
                                            href={church.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="break-all underline underline-offset-4"
                                        >
                                            {church.link.replace(
                                                /^https?:\/\/(www\.)?/,
                                                '',
                                            )}
                                        </a>
                                    ) : (
                                        '-'
                                    )}
                                </td>
                                <td className={cell}>
                                    {church.contact}
                                    <div className="text-muted-foreground">
                                        {church.whatsapp}
                                    </div>
                                </td>
                                <td className={`${cell} whitespace-nowrap`}>
                                    {day(church.registeredAt)}
                                </td>
                                {status === 'rejected' && (
                                    <td className={cell}>{church.note}</td>
                                )}
                                {waiting && (
                                    <td className={cell}>
                                        <div className="flex justify-end gap-2">
                                            <Button
                                                size="sm"
                                                disabled={busy}
                                                onClick={() =>
                                                    router.post(
                                                        verify.url(church.id),
                                                        {},
                                                        {
                                                            preserveScroll: true,
                                                            onStart: () =>
                                                                setBusy(true),
                                                            onFinish: () =>
                                                                setBusy(false),
                                                        },
                                                    )
                                                }
                                            >
                                                <Check />
                                                Verifikasi
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    setRejecting(church)
                                                }
                                            >
                                                <X />
                                                Tolak
                                            </Button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        ))}
                    </Table>
                )}
                <Pages links={churches.links} />
            </div>
            {rejecting && (
                <RejectDialog
                    church={rejecting}
                    onClose={() => setRejecting(null)}
                />
            )}
        </>
    );
}

Churches.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: home() },
        { title: 'Verifikasi Gereja', href: index() },
    ],
};
