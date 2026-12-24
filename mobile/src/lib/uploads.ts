import { API_URL, ApiError, authHeaders } from '@/lib/api';

export type UploadJob = {
    id: string;
    label: string;
    fileName: string;
    total: number;
    loaded: number;
    /** Bytes per second, smoothed. */
    speed: number;
    status: 'uploading' | 'done' | 'error' | 'canceled';
    error?: string;
    /** Screen to open from a finished row. */
    returnTo?: string;
};

/*
 * Uploads that keep going while the admin moves to other screens: they
 * run outside any screen, and the tray above the tab bar shows them.
 */
let jobs: UploadJob[] = [];
const requests = new Map<string, XMLHttpRequest>();
const listeners = new Set<() => void>();

function emit() {
    jobs = [...jobs];
    listeners.forEach((listener) => listener());
}

function patch(id: string, next: Partial<UploadJob>) {
    jobs = jobs.map((job) => (job.id === id ? { ...job, ...next } : job));
    emit();
}

export function subscribeUploads(listener: () => void) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

export function getUploads(): UploadJob[] {
    return jobs;
}

function firstError(text: string): string {
    try {
        const body = JSON.parse(text) as {
            message?: string;
            errors?: Record<string, string[]>;
        };

        return (
            Object.values(body.errors ?? {})[0]?.[0] ??
            body.message ??
            'Unggahan gagal.'
        );
    } catch {
        return 'Unggahan gagal. Coba lagi.';
    }
}

/**
 * Sends a form with files to /api/v1{path} in the background. `size` is
 * the total bytes of the files (the picker knows it), for the MB counter.
 * Resolves when the upload ends; rejects with an ApiError on failure.
 */
export function startUpload({
    path,
    body,
    label,
    fileName,
    size,
    returnTo,
}: {
    path: string;
    body: FormData;
    label: string;
    fileName: string;
    size: number;
    returnTo?: string;
}): Promise<void> {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    jobs = [
        ...jobs,
        {
            id,
            label,
            fileName,
            total: size,
            loaded: 0,
            speed: 0,
            status: 'uploading',
            returnTo,
        },
    ];
    emit();

    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        requests.set(id, xhr);
        let lastTime = Date.now();
        let lastLoaded = 0;

        xhr.upload.onprogress = (event) => {
            const now = Date.now();
            const seconds = (now - lastTime) / 1000;

            if (seconds < 0.3) return;

            const current = jobs.find((job) => job.id === id);
            const instant = (event.loaded - lastLoaded) / seconds;
            lastTime = now;
            lastLoaded = event.loaded;
            patch(id, {
                loaded: event.loaded,
                total: event.total || size,
                speed: current?.speed
                    ? current.speed * 0.7 + instant * 0.3
                    : instant,
            });
        };

        xhr.onload = () => {
            requests.delete(id);

            if (xhr.status >= 200 && xhr.status < 300) {
                const total = jobs.find((job) => job.id === id)?.total ?? size;
                patch(id, { status: 'done', loaded: total });
                resolve();

                return;
            }

            const message =
                xhr.status === 413
                    ? 'File terlalu besar untuk server.'
                    : firstError(xhr.responseText);
            patch(id, { status: 'error', error: message });
            reject(new ApiError(message, xhr.status));
        };

        xhr.onerror = () => {
            requests.delete(id);
            const message = 'Koneksi terputus. Coba unggah lagi.';
            patch(id, { status: 'error', error: message });
            reject(new ApiError(message, 0));
        };

        xhr.onabort = () => {
            requests.delete(id);
            patch(id, { status: 'canceled' });
            reject(new ApiError('Unggahan dibatalkan.', 0));
        };

        xhr.open('POST', `${API_URL}/api/v1${path}`);
        xhr.setRequestHeader('Accept', 'application/json');
        Object.entries(authHeaders()).forEach(([key, value]) =>
            xhr.setRequestHeader(key, value),
        );
        xhr.send(body);
    });
}

export function cancelUpload(id: string) {
    requests.get(id)?.abort();
}

export function dismissUpload(id: string) {
    jobs = jobs.filter((job) => job.id !== id);
    emit();
}

export function clearFinished() {
    jobs = jobs.filter((job) => job.status === 'uploading');
    emit();
}

/** "850 KB", "12,4 MB". */
export function formatBytes(bytes: number): string {
    if (bytes < 1024 * 1024) {
        return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }

    return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}
