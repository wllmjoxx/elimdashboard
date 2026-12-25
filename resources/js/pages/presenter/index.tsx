import { Head, Link, router } from '@inertiajs/react';
import { MonitorPlay, Search } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { StatCard } from '@/components/stat-card';
import { Input } from '@/components/ui/input';
import { day, remaining } from '@/modules/presenter/format';
import { cell, Pages, StateBadge, Table } from '@/modules/presenter/ui';
import type { Page, State } from '@/modules/presenter/ui';
import { index } from '@/routes/presenter';
import { show } from '@/routes/presenter/customers';

type Customer = {
    id: number;
    name: string;
    city: string;
    plan: string;
    isChurch: boolean;
    churchStatus: string;
    churchLabel: string;
    state: State;
    endsAt: string;
    contact: string;
    whatsapp: string;
};

type Props = {
    customers: Page<Customer>;
    filters: { status: State | null; cari: string };
    counts: Record<State | 'endingSoon', number>;
};

export default function Customers({ customers, filters, counts }: Props) {
    const [search, setSearch] = useState(filters.cari);
    const visit = (status: string, cari: string) =>
        router.get(
            index.url(),
            { status: status || undefined, cari: cari || undefined },
            { preserveState: true, preserveScroll: true, replace: true },
        );

    return (
        <>
            <Head title="Pelanggan" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MonitorPlay}
                    title="Pelanggan"
                    description="Pemakai Elim Presenter. Pendaftar baru langsung masuk sebagai trial."
                />
                <div className="grid gap-4 sm:grid-cols-3">
                    <StatCard
                        label="Sedang trial"
                        value={counts.trial}
                        note={
                            counts.endingSoon > 0
                                ? `${counts.endingSoon} habis dalam 7 hari`
                                : undefined
                        }
                    />
                    <StatCard label="Berlangganan" value={counts.active} />
                    <StatCard label="Terkunci" value={counts.locked} />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <SegmentedTabs
                        value={filters.status ?? ''}
                        onChange={(status) => visit(status, search)}
                        tabs={[
                            { key: '', title: 'Semua' },
                            { key: 'trial', title: 'Trial' },
                            { key: 'active', title: 'Aktif' },
                            { key: 'locked', title: 'Terkunci' },
                        ]}
                    />
                    <form
                        role="search"
                        className="relative w-full sm:w-72"
                        onSubmit={(event) => {
                            event.preventDefault();
                            visit(filters.status ?? '', search);
                        }}
                    >
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            type="search"
                            className="pl-9"
                            placeholder="Cari nama atau PIC"
                            aria-label="Cari nama atau PIC"
                            maxLength={80}
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </form>
                </div>
                {customers.data.length === 0 ? (
                    <EmptyState
                        icon={MonitorPlay}
                        title={
                            filters.cari || filters.status
                                ? 'Tidak ditemukan'
                                : 'Belum ada pelanggan'
                        }
                    />
                ) : (
                    <Table
                        columns={[
                            'Pelanggan',
                            'PIC',
                            'Paket',
                            'Status',
                            'Berlaku sampai',
                        ]}
                    >
                        {customers.data.map((customer) => (
                            <tr key={customer.id}>
                                <td className={cell}>
                                    <Link
                                        href={show(customer.id)}
                                        className="font-medium hover:underline"
                                    >
                                        {customer.name}
                                    </Link>
                                    <div className="text-muted-foreground">
                                        {customer.city}
                                    </div>
                                </td>
                                <td className={cell}>
                                    {customer.contact}
                                    <div className="text-muted-foreground">
                                        {customer.whatsapp}
                                    </div>
                                </td>
                                <td className={cell}>
                                    {customer.plan}
                                    {customer.isChurch &&
                                        customer.churchStatus !==
                                            'verified' && (
                                            <div className="text-muted-foreground">
                                                {customer.churchLabel}
                                            </div>
                                        )}
                                </td>
                                <td className={cell}>
                                    <StateBadge state={customer.state} />
                                </td>
                                <td className={`${cell} whitespace-nowrap`}>
                                    {day(customer.endsAt)}
                                    <div className="text-muted-foreground">
                                        {remaining(customer.endsAt)}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </Table>
                )}
                <Pages links={customers.links} />
            </div>
        </>
    );
}

Customers.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: index() },
        { title: 'Pelanggan', href: index() },
    ],
};
