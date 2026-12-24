import { Head, Link, router } from '@inertiajs/react';
import { SelectField } from '@/components/select-field';
import {
    Archive,
    Check,
    ChevronLeft,
    ChevronRight,
    HandHeart,
    Printer,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Option, PrayerRow, Week } from '@/modules/prayer/types';
import { formatSentAt } from '@/modules/prayer/types';
import { destroy, index, print, status as statusRoute } from '@/routes/prayer';

type Row = PrayerRow & { can: { mark: boolean; delete: boolean } };

type Props = {
    week: Week;
    filters: { status: string | null; category: string | null };
    requests: Row[];
    statuses: (Option & { count: number })[];
    categories: Option[];
    canExport: boolean;
    flash: string | null;
};

/** Tim Doa panel: prayer requests of one week (PRD 4.6). */
export default function PrayerIndex({
    week,
    filters,
    requests,
    statuses,
    categories,
    canExport,
    flash,
}: Props) {
    const query = (changes: Record<string, string | null>) => {
        const next = { week: week.start, ...filters, ...changes };

        return Object.fromEntries(
            Object.entries(next).filter(([, value]) => value),
        ) as Record<string, string>;
    };

    const visit = (changes: Record<string, string | null>) =>
        router.get(
            index.url({ query: query(changes) }),
            {},
            { preserveScroll: true, preserveState: true },
        );

    const mark = (row: Row, status: PrayerRow['status']) =>
        router.post(
            statusRoute.url(row.id),
            { status },
            { preserveScroll: true },
        );

    const remove = (row: Row) => {
        if (
            window.confirm(
                `Hapus pokok doa dari ${row.fullName}? Tindakan ini tidak dapat dibatalkan.`,
            )
        ) {
            router.delete(destroy.url(row.id), { preserveScroll: true });
        }
    };

    return (
        <>
            <Head title="Doa Mingguan" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={HandHeart}
                    title="Doa Mingguan"
                    description="Pokok doa jemaat dan tamu, dikelompokkan per minggu (Senin–Minggu WIB). Bersifat rahasia."
                    actions={
                        <>
                            {canExport && (
                                <Button asChild variant="outline">
                                    <a
                                        href={print.url({ query: query({}) })}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <Printer />
                                        Cetak / PDF
                                    </a>
                                </Button>
                            )}
                        </>
                    }
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1 rounded-full border p-1">
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            onClick={() => visit({ week: week.previous })}
                            aria-label="Minggu sebelumnya"
                        >
                            <ChevronLeft />
                        </Button>
                        <span className="min-w-40 text-center text-sm font-medium">
                            {week.label}
                            {week.isCurrent && (
                                <span className="text-muted-foreground">
                                    {' '}
                                    · minggu ini
                                </span>
                            )}
                        </span>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="rounded-full"
                            onClick={() => visit({ week: week.next })}
                            disabled={!week.hasNext}
                            aria-label="Minggu berikutnya"
                        >
                            <ChevronRight />
                        </Button>
                    </div>

                    <label className="sr-only" htmlFor="filter-status">
                        Status
                    </label>
                    <SelectField
                        id="filter-status"
                        value={filters.status ?? ''}
                        onChange={(value) => visit({ status: value || null })}
                        options={[
                            { value: '', label: 'Semua status' },
                            ...statuses.map((item) => ({
                                value: String(item.value),
                                label: `${item.label} (${item.count})`,
                            })),
                        ]}
                    />

                    <label className="sr-only" htmlFor="filter-category">
                        Kategori
                    </label>
                    <SelectField
                        id="filter-category"
                        value={filters.category ?? ''}
                        onChange={(value) => visit({ category: value || null })}
                        options={[
                            { value: '', label: 'Semua kategori' },
                            ...categories.map((item) => ({
                                value: String(item.value),
                                label: item.label,
                            })),
                        ]}
                    />
                </div>

                {requests.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                        Tidak ada pokok doa untuk pilihan ini.
                    </p>
                ) : (
                    <ul className="grid gap-4 lg:grid-cols-2">
                        {requests.map((row) => (
                            <li
                                key={row.id}
                                className={cn(
                                    'flex flex-col rounded-xl border p-5',
                                    row.status === 'archived' && 'opacity-60',
                                )}
                            >
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                        <div className="font-semibold">
                                            {row.fullName}
                                            {row.age && (
                                                <span className="font-normal text-muted-foreground">
                                                    {' '}
                                                    · {row.age} th
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-sm text-muted-foreground">
                                            {[row.phone, row.address]
                                                .filter(Boolean)
                                                .join(' · ') || 'Tanpa kontak'}
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap gap-1">
                                        <Badge variant="outline">
                                            {row.category}
                                        </Badge>
                                        <Badge
                                            variant={
                                                row.status === 'new'
                                                    ? 'default'
                                                    : 'secondary'
                                            }
                                        >
                                            {row.statusLabel}
                                        </Badge>
                                    </div>
                                </div>
                                <p className="mt-3 flex-1 whitespace-pre-line">
                                    {row.body}
                                </p>
                                <div className="mt-3 text-xs text-muted-foreground">
                                    {formatSentAt(row.sentAt)} ·{' '}
                                    {row.isMember ? 'Jemaat' : 'Tamu'}
                                    {row.prayedBy &&
                                        ` · didoakan oleh ${row.prayedBy}`}
                                </div>
                                {(row.can.mark || row.can.delete) && (
                                    <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                                        {row.can.mark &&
                                            row.status === 'new' && (
                                                <Button
                                                    size="sm"
                                                    onClick={() =>
                                                        mark(row, 'prayed')
                                                    }
                                                >
                                                    <Check />
                                                    Didoakan
                                                </Button>
                                            )}
                                        {row.can.mark &&
                                            row.status !== 'answered' && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        mark(row, 'answered')
                                                    }
                                                >
                                                    <Sparkles />
                                                    Terjawab
                                                </Button>
                                            )}
                                        {row.can.mark &&
                                            row.status !== 'archived' && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        mark(row, 'archived')
                                                    }
                                                >
                                                    <Archive />
                                                    Arsipkan
                                                </Button>
                                            )}
                                        {row.can.delete && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="ml-auto"
                                                onClick={() => remove(row)}
                                                aria-label={`Hapus pokok doa dari ${row.fullName}`}
                                            >
                                                <Trash2 />
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}

                <p className="text-xs text-muted-foreground">
                    Setiap kali halaman ini dibuka, dicetak, atau diubah,
                    aksinya dicatat di audit log.{' '}
                    <Link
                        href={index.url()}
                        className="underline underline-offset-4"
                    >
                        Kembali ke minggu ini
                    </Link>
                </p>
            </div>
        </>
    );
}

PrayerIndex.layout = {
    breadcrumbs: [{ title: 'Doa Mingguan', href: '/admin/prayer' }],
};
