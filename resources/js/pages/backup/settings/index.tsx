import { Head, useForm } from '@inertiajs/react';
import { DatabaseBackup, Send } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { formatBytes } from '@/lib/bytes';
import { cn } from '@/lib/utils';
import { plan, send } from '@/routes/backup';

type Result = 'sent' | 'no-email' | 'not-sent' | 'no-password' | 'failed';

type Props = {
    ready: boolean;
    recipients: string[];
    every: number;
    choices: number[];
    next: string;
    history: {
        id: number;
        at: string;
        by: string;
        result: Result;
        sentTo: string | null;
        size: number;
    }[];
};

const results: Record<Result, string> = {
    sent: 'Terkirim',
    'no-email': 'Tidak dikirim, email belum diatur',
    'not-sent': 'Email gagal dikirim',
    'no-password': 'Gagal, password belum diatur',
    failed: 'Gagal dibuat',
};

export default function BackupSettings({
    ready,
    recipients,
    every,
    choices,
    next,
    history,
}: Props) {
    const sending = useForm({});
    const choosing = useForm({ every });

    return (
        <>
            <Head title="Cadangan database" />
            <section className="flex flex-col gap-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <h1 className="font-semibold">Cadangan database</h1>
                    <Button
                        disabled={!ready || sending.processing}
                        onClick={() =>
                            sending.submit(send(), { preserveScroll: true })
                        }
                    >
                        {sending.processing ? <Spinner /> : <Send />}
                        {sending.processing
                            ? 'Mengirim…'
                            : 'Kirim cadangan ke email'}
                    </Button>
                </div>

                <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-[10rem_1fr] sm:items-center sm:gap-y-4 [&>dd]:mb-2.5 sm:[&>dd]:mb-0">
                    <dt className="text-muted-foreground">Kirim otomatis</dt>
                    <dd>
                        <SegmentedTabs
                            className="bg-muted shadow-none"
                            tabs={choices.map((hours) => ({
                                key: String(hours),
                                title: `${hours} jam`,
                            }))}
                            value={String(every)}
                            onChange={(hours) => {
                                if (choosing.processing) {
                                    return;
                                }

                                choosing.transform(() => ({
                                    every: Number(hours),
                                }));
                                choosing.submit(plan(), {
                                    preserveScroll: true,
                                });
                            }}
                        />
                    </dd>
                    <dt className="text-muted-foreground">Berikutnya</dt>
                    <dd>{ready ? next : 'Password cadangan belum diatur'}</dd>
                    <dt className="text-muted-foreground">Dikirim ke</dt>
                    <dd className="break-all">
                        {recipients.join(', ') || 'Belum diatur'}
                    </dd>
                </dl>
            </section>

            <section className="!p-0">
                <h2 className="px-6 pt-5 pb-3 font-semibold">Riwayat</h2>
                {history.length === 0 ? (
                    <div className="px-6 pb-6">
                        <EmptyState
                            icon={DatabaseBackup}
                            title="Belum ada riwayat"
                        />
                    </div>
                ) : (
                    <ul className="divide-y divide-foreground/[0.07]">
                        {history.map((run) => (
                            <li
                                key={run.id}
                                className="flex items-start justify-between gap-4 px-6 py-3 text-sm"
                            >
                                <div className="min-w-0">
                                    <p className="font-medium tabular-nums">
                                        {run.at}
                                    </p>
                                    <p className="break-all text-muted-foreground">
                                        {run.sentTo ?? results[run.result]}
                                    </p>
                                </div>
                                <div className="shrink-0 text-right">
                                    <p
                                        className={cn(
                                            'font-medium',
                                            run.result === 'sent'
                                                ? 'text-emerald-700 dark:text-emerald-400'
                                                : 'text-destructive dark:text-red-400',
                                        )}
                                    >
                                        {run.result === 'sent'
                                            ? 'Terkirim'
                                            : 'Tidak terkirim'}
                                    </p>
                                    <p className="text-muted-foreground tabular-nums">
                                        {run.by}
                                        {run.size > 0 &&
                                            `, ${formatBytes(run.size)}`}
                                    </p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </>
    );
}
