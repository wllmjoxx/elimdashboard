import { Head, useForm } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    Check,
    MonitorPlay,
    Plus,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { FormDialog } from '@/components/form-dialog';
import InputError from '@/components/input-error';
import { PageHeader, SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { rupiah } from '@/modules/presenter/format';
import { index as home } from '@/routes/presenter';
import { index, update } from '@/routes/presenter/plans';

type Plan = {
    key: 'church' | 'general';
    name: string;
    price: number | null;
    freeMonths: number;
    summary: string;
    bible: boolean;
    benefits: string[];
};

type Props = { plans: Plan[]; minPrice: number; canEdit: boolean };

const BIBLE = 'Alkitab Terjemahan Baru';
const MAX_BENEFITS = 12;
const digits = (text: string) => Number(text.replace(/\D/g, ''));

function PlanForm({
    plan,
    minPrice,
    canEdit,
}: {
    plan: Plan;
    minPrice: number;
    canEdit: boolean;
}) {
    const [confirming, setConfirming] = useState(false);
    const form = useForm({
        price: plan.price ?? 0,
        free_months: plan.freeMonths,
        summary: plan.summary,
        bible: plan.bible,
        benefits: plan.benefits,
    });
    const { data, setData } = form;
    const errors = form.errors as Record<string, string | undefined>;
    const yearly = data.price * (12 - data.free_months);
    const setBenefits = (benefits: string[]) => setData('benefits', benefits);
    const move = (from: number, to: number) => {
        const next = [...data.benefits];
        [next[from], next[to]] = [next[to], next[from]];
        setBenefits(next);
    };
    const shown = [...(data.bible ? [BIBLE] : []), ...data.benefits].filter(
        Boolean,
    );

    return (
        <>
            <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        setConfirming(true);
                    }}
                >
                    <fieldset
                        disabled={!canEdit}
                        className="flex min-w-0 flex-col gap-7 panel p-6"
                    >
                        <section className="grid gap-4 sm:grid-cols-3">
                            <div className="grid content-start gap-2">
                                <Label htmlFor={`price-${plan.key}`}>
                                    Harga per bulan
                                </Label>
                                <Input
                                    id={`price-${plan.key}`}
                                    inputMode="numeric"
                                    placeholder="Belum ditentukan"
                                    value={
                                        data.price
                                            ? data.price.toLocaleString('id-ID')
                                            : ''
                                    }
                                    onChange={(event) =>
                                        setData(
                                            'price',
                                            digits(event.target.value),
                                        )
                                    }
                                />
                                <InputError message={errors.price} />
                            </div>
                            <div className="grid content-start gap-2">
                                <Label htmlFor={`free-${plan.key}`}>
                                    Bulan gratis per tahun
                                </Label>
                                <Input
                                    id={`free-${plan.key}`}
                                    inputMode="numeric"
                                    value={data.free_months}
                                    onChange={(event) =>
                                        setData(
                                            'free_months',
                                            Math.min(
                                                6,
                                                digits(event.target.value),
                                            ),
                                        )
                                    }
                                />
                                <InputError message={errors.free_months} />
                            </div>
                            <div className="grid content-start gap-2">
                                <span className="text-sm leading-none font-medium">
                                    Harga per tahun
                                </span>
                                <p className="flex h-9 items-center font-medium tabular-nums">
                                    {data.price ? rupiah(yearly) : '-'}
                                </p>
                            </div>
                            <div className="grid gap-2 sm:col-span-3">
                                <Label htmlFor={`summary-${plan.key}`}>
                                    Keterangan singkat
                                </Label>
                                <Input
                                    id={`summary-${plan.key}`}
                                    required
                                    maxLength={160}
                                    value={data.summary}
                                    onChange={(event) =>
                                        setData('summary', event.target.value)
                                    }
                                />
                                <InputError message={errors.summary} />
                            </div>
                        </section>
                        <section className="flex flex-col gap-3 border-t border-border pt-6">
                            <SectionHeader
                                title="Fitur aplikasi"
                                description="Membuka atau menutup fitur di Elim Presenter."
                            />
                            <div className="flex items-center justify-between gap-4 text-sm">
                                <Label htmlFor={`bible-${plan.key}`}>
                                    {BIBLE}
                                </Label>
                                <Switch
                                    id={`bible-${plan.key}`}
                                    disabled={!canEdit}
                                    checked={data.bible}
                                    onCheckedChange={(checked) =>
                                        setData('bible', checked)
                                    }
                                />
                            </div>
                        </section>
                        <section className="flex flex-col gap-3 border-t border-border pt-6">
                            <SectionHeader
                                title="Benefit"
                                description="Teks untuk pelanggan, tidak mengubah fitur aplikasi."
                                actions={
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={
                                            data.benefits.length >= MAX_BENEFITS
                                        }
                                        onClick={() =>
                                            setBenefits([...data.benefits, ''])
                                        }
                                    >
                                        <Plus />
                                        Tambah
                                    </Button>
                                }
                            />
                            {data.benefits.map((benefit, i) => (
                                <div key={i}>
                                    <div className="flex items-center gap-1">
                                        <Input
                                            aria-label={`Benefit ${i + 1}`}
                                            required
                                            maxLength={120}
                                            placeholder="Tulis benefit"
                                            value={benefit}
                                            onChange={(event) =>
                                                setBenefits(
                                                    data.benefits.map(
                                                        (item, j) =>
                                                            j === i
                                                                ? event.target
                                                                      .value
                                                                : item,
                                                    ),
                                                )
                                            }
                                        />
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Naikkan benefit ${i + 1}`}
                                            disabled={i === 0}
                                            onClick={() => move(i, i - 1)}
                                        >
                                            <ArrowUp />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Turunkan benefit ${i + 1}`}
                                            disabled={
                                                i === data.benefits.length - 1
                                            }
                                            onClick={() => move(i, i + 1)}
                                        >
                                            <ArrowDown />
                                        </Button>
                                        <Button
                                            type="button"
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Hapus benefit ${i + 1}`}
                                            onClick={() =>
                                                setBenefits(
                                                    data.benefits.filter(
                                                        (_, j) => j !== i,
                                                    ),
                                                )
                                            }
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                    <InputError
                                        message={errors[`benefits.${i}`]}
                                    />
                                </div>
                            ))}
                        </section>
                        {canEdit && (
                            <div className="flex justify-end border-t border-border pt-6">
                                <Button
                                    type="submit"
                                    disabled={form.processing || !form.isDirty}
                                >
                                    Simpan
                                </Button>
                            </div>
                        )}
                    </fieldset>
                </form>
                <aside className="flex flex-col gap-3 lg:sticky lg:top-22">
                    <h2 className="text-sm text-muted-foreground">Pratinjau</h2>
                    <div className="panel p-6">
                        <p className="text-xl font-bold">{plan.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {data.summary}
                        </p>
                        {data.price ? (
                            <>
                                <p className="mt-4 text-3xl font-bold tabular-nums">
                                    {rupiah(yearly)}
                                </p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    per tahun, atau {rupiah(data.price)} per
                                    bulan
                                </p>
                                {data.free_months > 0 && (
                                    <p className="mt-1 text-sm font-medium">
                                        Gratis {data.free_months} bulan, hemat{' '}
                                        {rupiah(data.price * data.free_months)}
                                    </p>
                                )}
                            </>
                        ) : (
                            <p className="mt-4 font-medium">
                                Harga belum tersedia
                            </p>
                        )}
                        <ul className="mt-5 flex flex-col gap-3 border-t border-border pt-5 text-sm">
                            {shown.map((benefit, i) => (
                                <li key={i} className="flex gap-2.5">
                                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                                    {benefit}
                                </li>
                            ))}
                        </ul>
                    </div>
                </aside>
            </div>
            <FormDialog
                open={confirming}
                onClose={() => setConfirming(false)}
                size="sm"
                title={`Simpan paket ${plan.name}?`}
                processing={form.processing}
                canSubmit={data.price >= minPrice}
                onSubmit={() =>
                    form.put(update.url(plan.key), {
                        preserveScroll: true,
                        onSuccess: () => form.setDefaults(),
                        onFinish: () => setConfirming(false),
                    })
                }
            >
                <p className="text-sm">
                    {data.price >= minPrice
                        ? 'Langsung tampil di halaman pilih paket. Tagihan yang sudah terbit tidak berubah.'
                        : `Harga minimal ${rupiah(minPrice)}.`}
                </p>
            </FormDialog>
        </>
    );
}

export default function Plans({ plans, minPrice, canEdit }: Props) {
    const [key, setKey] = useState(plans[0].key);

    return (
        <>
            <Head title="Paket & Harga" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MonitorPlay}
                    title="Paket & Harga"
                    description={
                        canEdit
                            ? 'Tampil di halaman pilih paket pelanggan.'
                            : 'Tampil di halaman pilih paket pelanggan. Hanya penyetuju yang bisa mengubah.'
                    }
                />
                <SegmentedTabs
                    value={key}
                    onChange={setKey}
                    tabs={plans.map((plan) => ({
                        key: plan.key,
                        title: plan.name,
                    }))}
                />
                {/* Both stay mounted, so switching tabs keeps unsaved text. */}
                {plans.map((plan) => (
                    <div key={plan.key} hidden={plan.key !== key}>
                        <PlanForm
                            plan={plan}
                            minPrice={minPrice}
                            canEdit={canEdit}
                        />
                    </div>
                ))}
            </div>
        </>
    );
}

Plans.layout = {
    breadcrumbs: [
        { title: 'Elim Presenter', href: home() },
        { title: 'Paket & Harga', href: index() },
    ],
};
