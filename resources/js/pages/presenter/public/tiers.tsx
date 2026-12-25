import { Head, router } from '@inertiajs/react';
import {
    ArrowRight,
    BadgeCheck,
    Check,
    CircleAlert,
    Clock,
    Gift,
    MessageCircle,
    Unlink,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { AppearanceMenu } from '@/components/appearance-menu';
import { publicButton } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { Panel } from '@/modules/landing/components';
import { ChurchForm } from '@/modules/presenter/church-form';
import { rupiah } from '@/modules/presenter/format';
import { contact } from '@/routes/landing';
import { invoice as order } from '@/routes/presenter/public';

type Billing = 'monthly' | 'yearly';

/** Team check of the church details; the church price needs `verified`. */
type ChurchStatus = 'verified' | 'pending' | 'rejected' | 'none';

type Tier = {
    key: string;
    /** Only churches checked by the team may buy this one. */
    churchOnly: boolean;
    name: string;
    /** Rupiah per month; null until the team has set it. */
    price: number | null;
    /** Months a yearly payment does not charge for. */
    freeMonths: number;
    summary: string;
    features: string[];
};

type Props = {
    /** null: the code in the address is unknown or no longer valid. */
    customer: {
        code: string;
        name: string;
        maskedEmail: string;
        state: 'trial' | 'active' | 'locked';
        endsAt: string;
        status: ChurchStatus;
        /** What the team could not confirm, when rejected. */
        note: string | null;
    } | null;
    tiers: Tier[];
    /** Day the paid period starts (ISO date). */
    startsAt: string | null;
    /** The bill that waits for payment. */
    invoice: {
        number: string;
        plan: string;
        billing: string;
        amount: number;
    } | null;
};

const YEAR = 12;

const addMonths = (iso: string, count: number) => {
    const [year, month, day] = iso.split('-').map(Number);
    const last = new Date(year, month + count, 0).getDate();

    return new Date(year, month - 1 + count, Math.min(day, last));
};

const longDate = (date: Date) =>
    date.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

/** Shell without the church menu, so the only thing to do here is choose. */
function Shell({ children }: { children: ReactNode }) {
    return (
        <div
            data-public-site
            className="relative isolate flex min-h-screen flex-col bg-band text-foreground"
        >
            <div
                aria-hidden="true"
                className="grain pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ember"
            />
            <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-5 text-band-fg sm:px-6 sm:pt-7">
                <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-full border border-band-line">
                        <AppLogoIcon className="size-6 fill-flame" />
                    </span>
                    <span className="font-display text-lg font-extrabold tracking-tight">
                        Elim Presenter
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <a
                        href={contact.url()}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-band-fg hover:bg-band-fg/10"
                    >
                        <MessageCircle className="size-4" />
                        Bantuan
                    </a>
                    <AppearanceMenu className="size-11 rounded-full border border-band-line bg-transparent text-band-fg shadow-none hover:bg-band-fg/10 dark:hover:bg-band-fg/10" />
                </div>
            </header>
            {children}
        </div>
    );
}

function BillingSwitch({
    value,
    onChange,
}: {
    value: Billing;
    onChange: (value: Billing) => void;
}) {
    const options = [
        ['monthly', 'Bulanan'],
        ['yearly', 'Tahunan'],
    ] as const;

    return (
        <fieldset className="shrink-0">
            <legend className="sr-only">Cara bayar</legend>
            <div className="grid grid-cols-2 rounded-full bg-black/[0.07] p-1 sm:inline-grid dark:bg-white/10">
                {options.map(([key, label]) => (
                    <label key={key} className="cursor-pointer">
                        <input
                            type="radio"
                            name="billing"
                            value={key}
                            checked={value === key}
                            onChange={() => onChange(key)}
                            className="peer sr-only"
                        />
                        <span className="flex min-h-11 items-center justify-center rounded-full px-7 font-semibold text-band-muted transition-colors duration-200 peer-checked:bg-band-solid peer-checked:text-band-solid-fg peer-focus-visible:ring-[3px] peer-focus-visible:ring-flame/60">
                            {label}
                        </span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}

const statuses = {
    verified: { label: 'Terverifikasi', icon: BadgeCheck },
    pending: { label: 'Sedang diperiksa', icon: Clock },
    rejected: { label: 'Data belum cocok', icon: CircleAlert },
    none: { label: 'Perlu data gereja', icon: CircleAlert },
};

function StatusPill({ status }: { status: ChurchStatus }) {
    const { label, icon: Icon } = statuses[status];

    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold',
                status === 'verified'
                    ? 'bg-emerald-600/12 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
                    : 'bg-flame/12 text-flame-strong dark:bg-flame/15',
            )}
        >
            <Icon aria-hidden="true" className="size-4" />
            {label}
        </span>
    );
}

/** Twelve months side by side; paying yearly turns the last ones into gifts. */
function YearStrip({
    billing,
    freeMonths,
    startsAt,
    payable,
    onYearly,
}: {
    billing: Billing;
    freeMonths: number;
    startsAt: string;
    payable: boolean;
    onYearly: () => void;
}) {
    const yearly = billing === 'yearly';
    const paidMonths = YEAR - freeMonths;

    return (
        <section className="dark relative isolate overflow-hidden rounded-[1.75rem] bg-[#0b0911] p-5 text-white ring-1 ring-white/10 sm:px-8 sm:py-6">
            <div
                aria-hidden="true"
                className={cn(
                    'grain absolute inset-0 -z-10 bg-[radial-gradient(60%_120%_at_100%_100%,rgb(255_90_30/0.75),transparent_70%),radial-gradient(45%_90%_at_70%_0%,rgb(214_36_140/0.4),transparent_70%),radial-gradient(50%_90%_at_0%_100%,rgb(88_70_240/0.4),transparent_70%)] transition-opacity duration-500',
                    !yearly && 'opacity-35',
                )}
            />
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div aria-live="polite">
                    <h2 className="font-display text-3xl leading-none font-black tracking-[-0.03em] text-balance sm:text-5xl">
                        {freeMonths === 0
                            ? 'Bayar sekali untuk setahun'
                            : yearly
                              ? `Bayar ${paidMonths} bulan, pakai 12 bulan`
                              : `Bayar tahunan, gratis ${freeMonths} bulan`}
                    </h2>
                    <p className="mt-3 text-white/80">
                        {yearly && !payable
                            ? 'Sekali bayar untuk setahun penuh.'
                            : yearly
                              ? `Sekali bayar, aktif sampai ${longDate(addMonths(startsAt, YEAR))}.`
                              : `Dengan bayar bulanan, setahun Anda membayar ${YEAR} kali.`}
                    </p>
                </div>
                {!yearly && (
                    <button
                        type="button"
                        onClick={onYearly}
                        className={cn(
                            publicButton.solid,
                            'shrink-0 cursor-pointer',
                        )}
                    >
                        <Gift className="size-4" />
                        Pilih tahunan
                    </button>
                )}
            </div>

            <ol className="mt-6 grid grid-cols-6 gap-1.5 sm:gap-2 lg:grid-cols-12">
                {Array.from({ length: YEAR }, (_, i) => {
                    const free = yearly && i >= paidMonths;
                    const month = addMonths(startsAt, i).toLocaleDateString(
                        'id-ID',
                        { month: 'short' },
                    );

                    return (
                        <li
                            key={i}
                            style={{
                                transitionDelay: free
                                    ? `${(i - paidMonths) * 120}ms`
                                    : undefined,
                            }}
                            className={cn(
                                'flex h-[4.5rem] flex-col items-center justify-between rounded-xl py-2.5 transition duration-300 ease-soft sm:h-[5.25rem] sm:rounded-2xl sm:py-2.5',
                                free
                                    ? 'bg-gradient-to-b from-[#ffb25c] to-[#f97316] text-[#1a0d05] shadow-[0_10px_30px_-8px_rgb(249_115_22/0.8)] lg:-translate-y-1.5'
                                    : 'bg-white/[0.12] text-white',
                            )}
                        >
                            <span className="text-sm font-semibold sm:text-base">
                                {month}
                            </span>
                            {free ? (
                                <span className="flex flex-col items-center gap-0.5 text-xs font-bold sm:text-sm">
                                    <Gift
                                        aria-hidden="true"
                                        className="hidden size-4 sm:block"
                                    />
                                    Gratis
                                </span>
                            ) : (
                                <span className="text-xs text-white/75 sm:text-sm">
                                    {yearly ? 'Dibayar' : 'Bayar'}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

/** What a billing choice costs, or null while the price is not set. */
const amount = (tier: Tier, yearly: boolean) =>
    tier.price === null
        ? null
        : tier.price * (yearly ? YEAR - tier.freeMonths : 1);

function TierPrice({ tier, yearly }: { tier: Tier; yearly: boolean }) {
    const total = amount(tier, yearly);

    if (tier.price === null || total === null) {
        return (
            <p className="mt-4 font-display text-2xl font-black tracking-tight">
                Harga belum tersedia
            </p>
        );
    }

    return (
        <>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                <span className="font-display text-[2rem] font-black tracking-tight tabular-nums sm:text-5xl">
                    {rupiah(total)}
                </span>
                <span className="text-muted-foreground">
                    {yearly ? 'per tahun' : 'per bulan'}
                </span>
            </p>
            <p className="mt-2 tabular-nums">
                {yearly && tier.freeMonths > 0 ? (
                    <>
                        <s className="text-muted-foreground">
                            {rupiah(tier.price * YEAR)}
                        </s>{' '}
                        <span className="font-semibold text-flame-strong">
                            Hemat {rupiah(tier.price * tier.freeMonths)}
                        </span>
                    </>
                ) : (
                    <span className="text-muted-foreground">
                        {yearly
                            ? `${rupiah(tier.price)} per bulan`
                            : `${rupiah(tier.price * YEAR)} dalam setahun`}
                    </span>
                )}
            </p>
        </>
    );
}

function TierCard({
    tier,
    billing,
    status,
    selected,
    onSelect,
}: {
    tier: Tier;
    billing: Billing;
    status: ChurchStatus;
    selected: boolean;
    onSelect: () => void;
}) {
    const yearly = billing === 'yearly';

    return (
        <label className="group block h-full cursor-pointer">
            <input
                type="radio"
                name="tier"
                value={tier.key}
                checked={selected}
                onChange={onSelect}
                className="peer sr-only"
            />
            <Panel
                className={cn(
                    'flex h-full flex-col rounded-[1.75rem] p-4 transition-shadow duration-200 peer-focus-visible:ring-[3px] peer-focus-visible:ring-flame/60 sm:p-5',
                    selected
                        ? 'ring-2 ring-flame dark:ring-flame'
                        : 'group-hover:ring-foreground/25',
                )}
            >
                <div className="flex flex-1 flex-col px-2 pt-2 pb-2 sm:px-3">
                    <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <h2 className="font-display text-3xl font-black tracking-tight">
                                {tier.name}
                            </h2>
                            {tier.churchOnly && <StatusPill status={status} />}
                        </div>
                        <span
                            aria-hidden="true"
                            className={cn(
                                'grid size-7 place-items-center rounded-full border-2 transition-colors',
                                selected
                                    ? 'border-flame bg-flame text-white dark:text-black'
                                    : 'border-foreground/25',
                            )}
                        >
                            {selected && (
                                <Check className="size-4" strokeWidth={3} />
                            )}
                        </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{tier.summary}</p>

                    <TierPrice tier={tier} yearly={yearly} />

                    <div className="mt-6 border-t border-foreground/10 pt-5">
                        <ul className="grid gap-2.5">
                            {tier.features.map((feature) => (
                                <li key={feature} className="flex gap-2.5">
                                    <Check
                                        aria-hidden="true"
                                        className="mt-1 size-4 shrink-0 text-flame-strong"
                                    />
                                    {feature}
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </Panel>
        </label>
    );
}

const questions = [
    [
        'Kapan aplikasi terbuka lagi?',
        'Otomatis setelah pembayaran diterima, selama PC tersambung ke internet.',
    ],
    [
        'Apakah data saya hilang?',
        'Tidak. Lagu, media, dan pengaturan tetap ada di PC Anda.',
    ],
    [
        'Bagaimana perpanjangannya?',
        'Buka halaman ini lagi dan pilih paketnya. Kode lisensinya tetap sama.',
    ],
];

export default function Tiers({ customer, tiers, startsAt, invoice }: Props) {
    const [chosen, setChosen] = useState(
        // Registered as non-church: start on a package they can buy now.
        customer?.status === 'none'
            ? tiers.find((t) => !t.churchOnly)?.key
            : tiers[0]?.key,
    );
    const [formOpen, setFormOpen] = useState(false);
    const [ordering, setOrdering] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [billing, setBilling] = useState<Billing>('yearly');
    const yearly = billing === 'yearly';
    const tier = tiers.find((t) => t.key === chosen);

    if (!customer || !tier || !startsAt) {
        return (
            <>
                <Head title="Link tidak berlaku" />
                <main className="flex flex-1 items-center justify-center px-4 py-16">
                    <Panel className="w-full max-w-md p-8 text-center sm:p-10">
                        <Unlink className="mx-auto size-8 text-flame-strong" />
                        <h1 className="mt-5 font-display text-3xl font-black tracking-tight">
                            Link tidak berlaku
                        </h1>
                        <p className="mt-3 text-muted-foreground">
                            Buka lagi halaman ini lewat tombol Pilih paket di
                            aplikasi Elim Presenter.
                        </p>
                        <a
                            href={contact.url()}
                            className={cn(publicButton.solid, 'mt-7 w-full')}
                        >
                            Hubungi tim
                        </a>
                    </Panel>
                </main>
            </>
        );
    }

    const { status, maskedEmail, note } = customer;
    const payable = !tier.churchOnly || status === 'verified';
    const total = amount(tier, yearly);

    const pay = () =>
        router.post(
            order.url(customer.code),
            { plan: tier.key, billing },
            {
                preserveScroll: true,
                onStart: () => {
                    setOrdering(true);
                    setError(null);
                },
                onError: (errors) => setError(Object.values(errors)[0]),
                onFinish: () => setOrdering(false),
            },
        );

    return (
        <>
            <Head title="Pilih paket Elim Presenter">
                <meta name="robots" content="noindex" />
                <meta name="referrer" content="no-referrer" />
            </Head>
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-12 sm:px-6">
                <p className="text-band-muted">
                    {customer.name} ·{' '}
                    {customer.state === 'locked'
                        ? 'masa pakai habis'
                        : 'aktif sampai'}{' '}
                    {longDate(new Date(customer.endsAt))}
                </p>
                <div className="mt-2 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
                    <h1 className="font-display text-4xl leading-[0.95] font-black tracking-[-0.035em] text-balance text-band-fg sm:text-6xl">
                        Pilih paket untuk lanjut
                    </h1>
                    <BillingSwitch value={billing} onChange={setBilling} />
                </div>

                {invoice && (
                    <Panel
                        role="status"
                        className="mt-6 rounded-[1.75rem] p-5 sm:px-8"
                    >
                        <p className="font-display text-lg font-extrabold tracking-tight tabular-nums">
                            Tagihan {invoice.number}: {invoice.plan},{' '}
                            {invoice.billing.toLowerCase()},{' '}
                            {rupiah(invoice.amount)}
                        </p>
                        <p className="mt-1 text-muted-foreground">
                            Pembayaran online belum dibuka. Hubungi tim untuk
                            cara bayarnya.
                        </p>
                    </Panel>
                )}

                <div className="mt-6">
                    <YearStrip
                        billing={billing}
                        freeMonths={tier.freeMonths}
                        startsAt={startsAt}
                        payable={payable}
                        onYearly={() => setBilling('yearly')}
                    />
                </div>

                <fieldset className="mt-4 lg:mt-5">
                    <legend className="sr-only">Paket langganan</legend>
                    <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
                        {tiers.map((t) => (
                            <TierCard
                                key={t.key}
                                tier={t}
                                billing={billing}
                                status={status}
                                selected={t.key === chosen}
                                onSelect={() => setChosen(t.key)}
                            />
                        ))}
                    </div>
                </fieldset>

                <section className="mt-14 grid gap-8 text-band-fg md:grid-cols-3">
                    {questions.map(([q, a]) => (
                        <div key={q}>
                            <h2 className="font-display text-lg font-extrabold tracking-tight">
                                {q}
                            </h2>
                            <p className="mt-1.5 text-band-muted">{a}</p>
                        </div>
                    ))}
                </section>
            </main>

            <div className="sticky bottom-0 z-10 mx-auto w-full max-w-6xl px-3 pb-3 sm:px-6 sm:pb-5">
                <div className="flex flex-col gap-3 rounded-[1.75rem] glass-float bg-[#faf8f4] p-4 text-band-fg sm:flex-row sm:items-center sm:justify-between sm:rounded-full sm:py-3 sm:pr-3 sm:pl-7 dark:bg-[#18181c]">
                    <div aria-live="polite">
                        <p className="font-display text-lg font-extrabold tracking-tight tabular-nums">
                            {payable
                                ? total === null
                                    ? `Harga ${tier.name} belum tersedia`
                                    : `${tier.name}, ${rupiah(total)} ${yearly ? 'per tahun' : 'per bulan'}`
                                : {
                                      pending: 'Data gereja sedang diperiksa',
                                      rejected: 'Data gereja belum cocok',
                                      none: 'Harga Gereja perlu data gereja',
                                      verified: '',
                                  }[status]}
                        </p>
                        <p className="text-sm text-band-muted">
                            {payable
                                ? (error ??
                                  (total === null
                                      ? 'Hubungi tim untuk info harganya.'
                                      : `Aktif sampai ${longDate(addMonths(startsAt, yearly ? YEAR : 1))}.`))
                                : {
                                      pending: `Hasilnya dikirim ke ${maskedEmail}, lalu Anda bisa bayar.`,
                                      rejected: note,
                                      none: 'Bisa dibayar setelah datanya diperiksa tim.',
                                      verified: '',
                                  }[status]}
                        </p>
                    </div>
                    {payable && total !== null ? (
                        <button
                            type="button"
                            disabled={ordering}
                            onClick={pay}
                            className={cn(
                                publicButton.solid,
                                'shrink-0 cursor-pointer',
                            )}
                        >
                            Buat tagihan
                            <ArrowRight className="size-4" />
                        </button>
                    ) : payable || status === 'pending' ? (
                        <a
                            href={contact.url()}
                            className={cn(publicButton.outline, 'shrink-0')}
                        >
                            Hubungi tim
                        </a>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setFormOpen(true)}
                            className={cn(
                                publicButton.solid,
                                'shrink-0 cursor-pointer',
                            )}
                        >
                            {status === 'rejected'
                                ? 'Perbaiki data'
                                : 'Isi data gereja'}
                        </button>
                    )}
                </div>
            </div>
            <ChurchForm
                code={customer.code}
                open={formOpen}
                note={status === 'rejected' ? (note ?? undefined) : undefined}
                onOpenChange={setFormOpen}
            />
        </>
    );
}

// A list replaces the default PublicLayout.
Tiers.layout = [Shell];
