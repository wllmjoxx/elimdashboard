import { router } from '@inertiajs/react';
import {
    ChevronDown,
    ChevronUp,
    CircleAlert,
    CircleCheck,
    CloudUpload,
    X,
} from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { formatBytes } from '@/lib/bytes';
import type { UploadJob } from '@/lib/uploads';
import {
    cancelUpload,
    clearFinished,
    dismissUpload,
    getUploads,
    subscribeUploads,
    uploading,
} from '@/lib/uploads';
import { cn } from '@/lib/utils';

function remaining(job: UploadJob): string {
    if (job.speed <= 0) {
        return 'menghitung…';
    }

    const seconds = Math.ceil((job.total - job.loaded) / job.speed);

    if (seconds < 60) {
        return `sisa ±${seconds} detik`;
    }

    return `sisa ±${Math.ceil(seconds / 60)} menit`;
}

/**
 * Upload tray in the bottom-right corner, as in Canva: every upload that is
 * running or just finished, with percent, MB sent of the total, speed and
 * time left. Stays while moving between pages; a finished row opens the
 * page the file belongs to.
 */
export function UploadTray() {
    const jobs = useSyncExternalStore(subscribeUploads, getUploads, getUploads);
    const [collapsed, setCollapsed] = useState(false);

    // Leaving the site (closing the tab, reloading) would stop the upload.
    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (uploading()) {
                event.preventDefault();
            }
        };
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    if (jobs.length === 0) {
        return null;
    }

    const running = jobs.filter((job) => job.status === 'uploading');
    const loaded = running.reduce((sum, job) => sum + job.loaded, 0);
    const total = running.reduce((sum, job) => sum + job.total, 0);
    const title =
        running.length > 0
            ? `Mengunggah ${running.length} file · ${total ? Math.floor((loaded / total) * 100) : 0}%`
            : 'Unggahan selesai';

    return (
        <section
            aria-label="Unggahan"
            className="upload-tray fixed right-4 bottom-4 z-[55] w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-[1.4rem]"
        >
            <header className="flex items-center gap-2 px-4 py-3">
                <CloudUpload className="size-4 text-flame-strong" />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {title}
                </p>
                <button
                    type="button"
                    onClick={() => setCollapsed((value) => !value)}
                    className="grid size-7 place-items-center rounded-full hover:bg-foreground/10"
                    aria-label={collapsed ? 'Buka daftar' : 'Kecilkan'}
                >
                    {collapsed ? (
                        <ChevronUp className="size-4" />
                    ) : (
                        <ChevronDown className="size-4" />
                    )}
                </button>
                {running.length === 0 && (
                    <button
                        type="button"
                        onClick={clearFinished}
                        className="grid size-7 place-items-center rounded-full hover:bg-foreground/10"
                        aria-label="Tutup"
                    >
                        <X className="size-4" />
                    </button>
                )}
            </header>

            {!collapsed && (
                <ul className="max-h-80 overflow-y-auto border-t border-foreground/10 p-1.5">
                    {jobs.map((job) => (
                        <Row key={job.id} job={job} />
                    ))}
                </ul>
            )}
        </section>
    );
}

function Row({ job }: { job: UploadJob }) {
    const percent = job.total
        ? Math.min(100, Math.floor((job.loaded / job.total) * 100))
        : 0;
    const done = job.status === 'done';
    const failed = job.status === 'error' || job.status === 'canceled';

    const body = (
        <>
            <span
                className={cn(
                    'grid size-8 shrink-0 place-items-center rounded-lg',
                    done
                        ? 'bg-[#34c759] text-white'
                        : failed
                          ? 'bg-destructive/15 text-destructive'
                          : 'bg-flame/15 text-flame-strong',
                )}
            >
                {done ? (
                    <CircleCheck className="size-4" />
                ) : failed ? (
                    <CircleAlert className="size-4" />
                ) : (
                    <CloudUpload className="size-4" />
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                    {job.fileName}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {job.label}
                </span>
                {job.status === 'uploading' && (
                    <>
                        <span
                            role="progressbar"
                            aria-valuenow={percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10"
                        >
                            <span
                                className="block h-full rounded-full bg-flame transition-[width] duration-300"
                                style={{ width: `${percent}%` }}
                            />
                        </span>
                        <span className="mt-1 block text-[11px] text-muted-foreground tabular-nums">
                            {percent}% · {formatBytes(job.loaded)} dari{' '}
                            {formatBytes(job.total)}
                            {job.speed > 0 &&
                                ` · ${formatBytes(job.speed)}/s · ${remaining(job)}`}
                        </span>
                    </>
                )}
                {done && (
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                        Selesai · {formatBytes(job.total)} · klik untuk membuka
                    </span>
                )}
                {failed && (
                    <span className="mt-0.5 block text-[11px] text-destructive">
                        {job.status === 'canceled' ? 'Dibatalkan' : job.error}
                    </span>
                )}
            </span>
        </>
    );

    return (
        <li className="flex items-start gap-1">
            {done ? (
                <button
                    type="button"
                    onClick={() => {
                        dismissUpload(job.id);
                        router.visit(job.returnUrl);
                    }}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-foreground/[0.06]"
                >
                    {body}
                </button>
            ) : (
                <div className="flex min-w-0 flex-1 items-start gap-3 px-2.5 py-2">
                    {body}
                </div>
            )}
            {job.status === 'uploading' ? (
                <button
                    type="button"
                    onClick={() => cancelUpload(job.id)}
                    className="mt-2 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
                    aria-label={`Batalkan ${job.fileName}`}
                >
                    <X className="size-4" />
                </button>
            ) : (
                failed && (
                    <button
                        type="button"
                        onClick={() => dismissUpload(job.id)}
                        className="mt-2 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10"
                        aria-label="Hapus dari daftar"
                    >
                        <X className="size-4" />
                    </button>
                )
            )}
        </li>
    );
}
