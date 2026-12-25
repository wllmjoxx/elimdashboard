import { Head, useHttp } from '@inertiajs/react';
import { Eye, EyeOff, MonitorPlay } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { day, moment, rupiah } from '@/modules/presenter/format';
import { cell, InvoiceBadge, StateBadge, Table } from '@/modules/presenter/ui';
import type { Invoice, State } from '@/modules/presenter/ui';
import { ProgressSteps } from '@/modules/schedules/progress';
import type { Step } from '@/modules/schedules/progress';
import { index } from '@/routes/presenter';
import { key as showKey } from '@/routes/presenter/customers';

type Customer = {
    id: number;
    name: string;
    city: string;
    plan: string;
    isChurch: boolean;
    churchStatus: 'none' | 'pending' | 'verified' | 'rejected';
    churchLabel: string;
    state: State;
    endsAt: string;
    contact: string;
    whatsapp: string;
    email: string;
    churchAddress: string | null;
    churchLink: string | null;
    churchNote: string | null;
    churchCheckedAt: string | null;
    registeredAt: string;
    trialEndsAt: string;
    paidUntil: string | null;
    maskedKey: string | null;
    hardwareId: string;
    pcName: string | null;
    appVersion: string | null;
    lastSeenAt: string | null;
};

type Props = {
    customer: Customer;
    invoices: Invoice[];
    canSeeKey: boolean;
};

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-4 border-t border-border py-3 text-sm first:border-t-0">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words">
                {children}
            </dd>
        </div>
    );
}

/** The code stays masked until asked for; each look is written down. */
function LicenseKey({
    customer,
    canSee,
}: {
    customer: Customer;
    canSee: boolean;
}) {
    const [key, setKey] = useState<string | null>(null);
    const { submit, processing } = useHttp();

    const toggle = async () => {
        if (key) {
            setKey(null);

            return;
        }

        const response = (await submit(showKey(customer.id))) as {
            key: string;
        };
        setKey(response.key);
    };

    return (
        <span className="inline-flex items-center gap-2 font-mono">
            {key ?? customer.maskedKey}
            {canSee && (
                <Button
                    size="icon"
                    variant="ghost"
                    disabled={processing}
                    aria-label={key ? 'Sembunyikan kode' : 'Lihat kode'}
                    onClick={() => void toggle()}
                >
                    {key ? <EyeOff /> : <Eye />}
                </Button>
            )}
        </span>
    );
}

function steps(customer: Customer, invoices: Invoice[]): Step[] {
    const paid = invoices.filter((invoice) => invoice.paidAt).at(-1);
    const churchStates = {
        none: 'todo',
        pending: 'current',
        verified: 'done',
        rejected: 'failed',
    } as const;

    return [
        {
            label: 'Daftar',
            state: 'done',
            note: day(customer.registeredAt),
        },
        {
            label: 'Trial',
            state: customer.state === 'trial' ? 'current' : 'done',
            note: `sampai ${day(customer.trialEndsAt)}`,
        },
        ...(customer.isChurch
            ? [
                  {
                      label: 'Verifikasi gereja',
                      state: churchStates[customer.churchStatus],
                      note: customer.churchLabel,
                  },
              ]
            : []),
        {
            label: 'Bayar',
            state: paid ? 'done' : 'todo',
            note: paid?.paidAt ? day(paid.paidAt) : undefined,
        },
        {
            label: customer.state === 'locked' ? 'Terkunci' : 'Aktif',
            state:
                customer.state === 'locked'
                    ? 'failed'
                    : customer.state === 'active'
                      ? 'current'
                      : 'todo',
            note: customer.paidUntil
                ? `sampai ${day(customer.paidUntil)}`
                : undefined,
        },
    ];
}

export default function CustomerPage({ customer, invoices, canSeeKey }: Props) {
    return (
        <>
            <Head title={customer.name} />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    back={{ href: index.url(), label: 'Pelanggan' }}
                    icon={MonitorPlay}
                    title={
                        <span className="flex flex-wrap items-center gap-3">
                            {customer.name}
                            <StateBadge state={customer.state} />
                        </span>
                    }
                    description={`${customer.city}. Berlaku sampai ${day(customer.endsAt)}.`}
                />
                <div className="overflow-x-auto panel p-6">
                    <div className="min-w-[34rem]">
                        <ProgressSteps steps={steps(customer, invoices)} />
                    </div>
                </div>
                <div className="grid items-start gap-6 lg:grid-cols-2">
                    <section className="panel p-6">
                        <SectionHeader title="Lisensi" />
                        <dl className="mt-3">
                            <Row label="Paket">{customer.plan}</Row>
                            <Row label="Kode">
                                {customer.maskedKey ? (
                                    <LicenseKey
                                        customer={customer}
                                        canSee={canSeeKey}
                                    />
                                ) : (
                                    'Dibuat setelah bayar'
                                )}
                            </Row>
                            <Row label="Nama PC">{customer.pcName ?? '-'}</Row>
                            <Row label="Kode PC">
                                <span className="font-mono">
                                    {customer.hardwareId}
                                </span>
                            </Row>
                            <Row label="Terakhir online">
                                {customer.lastSeenAt
                                    ? moment(customer.lastSeenAt)
                                    : '-'}
                            </Row>
                            <Row label="Versi aplikasi">
                                {customer.appVersion ?? '-'}
                            </Row>
                        </dl>
                    </section>
                    <section className="panel p-6">
                        <SectionHeader title="Data pendaftar" />
                        <dl className="mt-3">
                            <Row label="PIC">{customer.contact}</Row>
                            <Row label="WhatsApp">{customer.whatsapp}</Row>
                            <Row label="Email">{customer.email}</Row>
                            {customer.isChurch && (
                                <>
                                    <Row label="Status gereja">
                                        <Badge variant="secondary">
                                            {customer.churchLabel}
                                        </Badge>
                                    </Row>
                                    {customer.churchNote && (
                                        <Row label="Alasan">
                                            {customer.churchNote}
                                        </Row>
                                    )}
                                    <Row label="Alamat">
                                        {customer.churchAddress ?? '-'}
                                    </Row>
                                    <Row label="Link">
                                        {customer.churchLink ? (
                                            <a
                                                href={customer.churchLink}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="break-all underline underline-offset-4"
                                            >
                                                {customer.churchLink}
                                            </a>
                                        ) : (
                                            '-'
                                        )}
                                    </Row>
                                </>
                            )}
                        </dl>
                    </section>
                </div>
                {invoices.length > 0 && (
                    <section className="flex flex-col gap-3">
                        <SectionHeader title="Tagihan" />
                        <Table
                            columns={[
                                'Nomor',
                                'Paket',
                                'Jumlah',
                                'Status',
                                'Tanggal',
                            ]}
                        >
                            {invoices.map((invoice) => (
                                <tr key={invoice.id}>
                                    <td className={cell}>{invoice.number}</td>
                                    <td className={cell}>
                                        {invoice.plan},{' '}
                                        {invoice.billing.toLowerCase()}
                                    </td>
                                    <td className={`${cell} tabular-nums`}>
                                        {rupiah(invoice.amount)}
                                    </td>
                                    <td className={cell}>
                                        <InvoiceBadge invoice={invoice} />
                                    </td>
                                    <td className={cell}>
                                        {day(invoice.paidAt ?? invoice.dueAt)}
                                    </td>
                                </tr>
                            ))}
                        </Table>
                    </section>
                )}
            </div>
        </>
    );
}

CustomerPage.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: index() },
        { title: 'Pelanggan', href: index() },
    ],
};
