import { router } from '@inertiajs/react';

export type UploadJob = {
    id: string;
    /** What is being uploaded, e.g. "Video beranda". */
    label: string;
    fileName: string;
    total: number;
    loaded: number;
    /** Bytes per second, smoothed. */
    speed: number;
    status: 'uploading' | 'done' | 'error' | 'canceled';
    error?: string;
    /** Page to open from the finished row. */
    returnUrl: string;
    finishedAt?: number;
};

type Listener = () => void;

/*
 * Uploads that keep going while the admin moves to other pages: they run
 * outside any page (plain XHR), and the tray in the corner shows them.
 * Only closing or reloading the tab stops them, and the tab warns first.
 */
let jobs: UploadJob[] = [];
const xhrs = new Map<string, XMLHttpRequest>();
const listeners = new Set<Listener>();

function emit() {
    jobs = [...jobs];
    listeners.forEach((listener) => listener());
}

function patch(id: string, next: Partial<UploadJob>) {
    jobs = jobs.map((job) => (job.id === id ? { ...job, ...next } : job));
    emit();
}

export function subscribeUploads(listener: Listener) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

export function getUploads(): UploadJob[] {
    return jobs;
}

export function uploading(): boolean {
    return jobs.some((job) => job.status === 'uploading');
}

function csrf(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

function firstError(body: string): string {
    try {
        const json = JSON.parse(body) as {
            message?: string;
            errors?: Record<string, string[]>;
        };
        const first = json.errors ? Object.values(json.errors)[0]?.[0] : null;

        return first ?? json.message ?? 'Unggahan gagal.';
    } catch {
        return 'Unggahan gagal. Coba lagi.';
    }
}

/**
 * Sends a form with files to the server in the background and lists it in
 * the upload tray. When it finishes, the page it came from is refreshed if
 * it is still open.
 */
export function startUpload({
    url,
    data,
    label,
    fileName,
    returnUrl = window.location.pathname + window.location.search,
}: {
    url: string;
    data: FormData;
    label: string;
    fileName: string;
    returnUrl?: string;
}): string {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let total = 0;

    data.forEach((value) => {
        if (value instanceof File) {
            total += value.size;
        }
    });

    jobs = [
        ...jobs,
        {
            id,
            label,
            fileName,
            total,
            loaded: 0,
            speed: 0,
            status: 'uploading',
            returnUrl,
        },
    ];
    emit();

    const xhr = new XMLHttpRequest();
    xhrs.set(id, xhr);
    let lastTime = performance.now();
    let lastLoaded = 0;

    xhr.upload.onprogress = (event) => {
        const now = performance.now();
        const seconds = (now - lastTime) / 1000;

        if (seconds < 0.25 && event.loaded < event.total) {
            return;
        }

        const current = jobs.find((job) => job.id === id);
        const instant = (event.loaded - lastLoaded) / Math.max(seconds, 0.001);
        const speed = current?.speed
            ? current.speed * 0.7 + instant * 0.3
            : instant;
        lastTime = now;
        lastLoaded = event.loaded;
        patch(id, {
            loaded: event.loaded,
            total: event.total || total,
            speed,
        });
    };

    xhr.onload = () => {
        xhrs.delete(id);

        if (xhr.status >= 200 && xhr.status < 400) {
            patch(id, {
                status: 'done',
                loaded: jobs.find((job) => job.id === id)?.total ?? 0,
                finishedAt: Date.now(),
            });

            if (window.location.pathname === returnUrl.split('?')[0]) {
                router.reload();
            }

            return;
        }

        patch(id, {
            status: 'error',
            error:
                xhr.status === 413
                    ? 'File terlalu besar untuk server.'
                    : firstError(xhr.responseText),
        });
    };

    xhr.onerror = () => {
        xhrs.delete(id);
        patch(id, {
            status: 'error',
            error: 'Koneksi terputus. Coba unggah lagi.',
        });
    };

    xhr.onabort = () => {
        xhrs.delete(id);
        patch(id, { status: 'canceled' });
    };

    xhr.open('POST', url);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');
    xhr.setRequestHeader('X-XSRF-TOKEN', csrf());
    xhr.send(data);

    return id;
}

export function cancelUpload(id: string) {
    xhrs.get(id)?.abort();
}

/** Takes finished, failed and cancelled rows off the tray. */
export function clearFinished() {
    jobs = jobs.filter((job) => job.status === 'uploading');
    emit();
}

export function dismissUpload(id: string) {
    jobs = jobs.filter((job) => job.id !== id);
    emit();
}
