import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeftRight } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ProgressSteps } from '@/modules/schedules/progress';
import { swapSteps } from '@/modules/schedules/steps';
import type { SwapRow } from '@/modules/schedules/types';

type Props = {
    outgoing: SwapRow[];
    answered: SwapRow[];
    flash: string | null;
};

/** Tukar jadwal the servant asked for or answered, each with its progress. */
export default function MySwaps({ outgoing, answered, flash }: Props) {
    const swaps = [
        ...outgoing.map((swap) => ({ ...swap, mine: true })),
        ...answered.map((swap) => ({ ...swap, mine: false })),
    ].sort((a, b) => (b.sentAt ?? '').localeCompare(a.sentAt ?? ''));

    return (
        <>
            <Head title="Request Switch Schedule" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={ArrowLeftRight}
                    title="Request Switch Schedule"
                    description="Minta tukar dari tugas Anda di Jadwal Saya."
                />
                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {swaps.length === 0 ? (
                    <EmptyState
                        icon={ArrowLeftRight}
                        title="Belum ada permintaan"
                        action={
                            <Button variant="outline" asChild>
                                <Link href="/pelayanan/jadwal">
                                    Buka Jadwal Saya
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <ul className="flex flex-col gap-3">
                        {swaps.map((swap) => (
                            <li
                                key={swap.id}
                                className="flex flex-col gap-5 panel p-5"
                            >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <p className="font-medium">
                                            {swap.mine
                                                ? `Dengan ${swap.to}`
                                                : `Dari ${swap.from}`}
                                        </p>
                                        <p className="text-sm text-muted-foreground">
                                            {swap.duty}
                                            {swap.exchange &&
                                                ` ⇄ ${swap.exchange}`}
                                        </p>
                                    </div>
                                    {swap.mine && swap.status === 'pending' && (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                router.post(
                                                    `/pelayanan/jadwal/tukar/${swap.id}/batal`,
                                                    {},
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            Batalkan
                                        </Button>
                                    )}
                                </div>
                                <div className="max-w-2xl">
                                    <ProgressSteps
                                        steps={swapSteps(swap, swap.mine)}
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}

MySwaps.layout = {
    breadcrumbs: [
        { title: 'Izin & Tukar', href: '/pelayanan/jadwal/izin' },
        { title: 'Request Switch Schedule', href: '/pelayanan/jadwal/tukar' },
    ],
};
