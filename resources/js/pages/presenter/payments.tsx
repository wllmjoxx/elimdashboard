import { Head, Link, router } from '@inertiajs/react';
import { MonitorPlay } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { day, moment, rupiah } from '@/modules/presenter/format';
import { cell, InvoiceBadge, Pages, Table } from '@/modules/presenter/ui';
import type { Invoice, Page } from '@/modules/presenter/ui';
import { index as home, payments } from '@/routes/presenter';
import { show } from '@/routes/presenter/customers';

type Props = {
    invoices: Page<Invoice & { customer: { id: number; name: string } }>;
    status: Invoice['status'] | null;
};

export default function Payments({ invoices, status }: Props) {
    return (
        <>
            <Head title="Pembayaran" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MonitorPlay}
                    title="Pembayaran"
                    description="Status berubah otomatis dari sistem pembayaran, tidak bisa ditandai lunas manual."
                />
                <SegmentedTabs
                    value={status ?? ''}
                    onChange={(next) =>
                        router.get(
                            payments.url(),
                            { status: next || undefined },
                            { preserveScroll: true, replace: true },
                        )
                    }
                    tabs={[
                        { key: '', title: 'Semua' },
                        { key: 'pending', title: 'Menunggu' },
                        { key: 'paid', title: 'Lunas' },
                        { key: 'expired', title: 'Kedaluwarsa' },
                    ]}
                />
                {invoices.data.length === 0 ? (
                    <EmptyState icon={MonitorPlay} title="Belum ada tagihan" />
                ) : (
                    <Table
                        columns={[
                            'Pelanggan',
                            'Paket',
                            'Jumlah',
                            'Status',
                            'Tanggal',
                            'Cara bayar',
                        ]}
                    >
                        {invoices.data.map((invoice) => (
                            <tr key={invoice.id}>
                                <td className={cell}>
                                    <Link
                                        href={show(invoice.customer.id)}
                                        className="font-medium hover:underline"
                                    >
                                        {invoice.customer.name}
                                    </Link>
                                    <div className="text-muted-foreground">
                                        {invoice.number}
                                    </div>
                                </td>
                                <td className={cell}>
                                    {invoice.plan}
                                    <div className="text-muted-foreground">
                                        {invoice.billing}
                                    </div>
                                </td>
                                <td className={`${cell} tabular-nums`}>
                                    {rupiah(invoice.amount)}
                                </td>
                                <td className={cell}>
                                    <InvoiceBadge invoice={invoice} />
                                </td>
                                <td className={`${cell} whitespace-nowrap`}>
                                    {invoice.paidAt
                                        ? moment(invoice.paidAt)
                                        : `Jatuh tempo ${day(invoice.dueAt)}`}
                                </td>
                                <td className={cell}>
                                    {invoice.method ?? '-'}
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
                <Pages links={invoices.links} />
            </div>
        </>
    );
}

Payments.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: home() },
        { title: 'Pembayaran', href: payments() },
    ],
};
