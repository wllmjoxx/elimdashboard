import Constants from 'expo-constants';

import { showInIsland } from './island';

// One small fetch wrapper for /api/v1: base URL, bearer token, JSON, and
// Laravel's validation errors turned into a typed error.

export const API_URL: string = String(
    Constants.expoConfig?.extra?.apiUrl ?? 'http://localhost:8000',
).replace(/\/$/, '');

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setToken(value: string | null): void {
    token = value;
}

export function getToken(): string | null {
    return token;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
    onUnauthorized = handler;
}

export function authHeaders(): Record<string, string> {
    return token ? { Authorization: `Bearer ${token}` } : {};
}

export class ApiError extends Error {
    constructor(
        message: string,
        public readonly status: number,
        public readonly errors: Record<string, string[]> = {},
    ) {
        super(message);
    }

    field(name: string): string | undefined {
        return this.errors[name]?.[0];
    }
}

interface Options {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    /** Sent by the app itself: does not keep an idle staff session open. */
    background?: boolean;
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
    const isForm =
        typeof FormData !== 'undefined' && options.body instanceof FormData;
    let response: Response;

    try {
        response = await fetch(`${API_URL}/api/v1${path}`, {
            method: options.method ?? 'GET',
            headers: {
                Accept: 'application/json',
                ...(options.background ? { 'X-Background': '1' } : {}),
                ...(options.body && !isForm
                    ? { 'Content-Type': 'application/json' }
                    : {}),
                ...authHeaders(),
            },
            body:
                options.body === undefined
                    ? undefined
                    : isForm
                      ? (options.body as FormData)
                      : JSON.stringify(options.body),
        });
    } catch {
        throw new ApiError(
            'Tidak dapat terhubung. Periksa koneksi internet Anda.',
            0,
        );
    }

    const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        errors?: Record<string, string[]>;
    };

    if (!response.ok) {
        if (response.status === 401 && token) {
            onUnauthorized?.();
        }

        const first = Object.values(data.errors ?? {})[0]?.[0];

        throw new ApiError(
            // "Too Many Attempts." and the like come from the framework.
            response.status === 429
                ? waitMessage(response.headers.get('Retry-After'))
                : first || data.message || messageFor(response.status),
            response.status,
            data.errors ?? {},
        );
    }

    // "Tersimpan." and the like come up at the top of the screen.
    if (
        options.method &&
        options.method !== 'GET' &&
        !options.background &&
        data.message
    ) {
        showInIsland(data.message);
    }

    return data as T;
}

function waitMessage(after: string | null): string {
    const seconds = Number(after);

    if (!(seconds > 0)) return messageFor(429);

    return `Terlalu banyak permintaan. Coba lagi ${
        seconds < 90
            ? `${Math.ceil(seconds)} detik`
            : `${Math.ceil(seconds / 60)} menit`
    } lagi.`;
}

function messageFor(status: number): string {
    switch (status) {
        case 401:
            return 'Sesi Anda berakhir. Silakan masuk kembali.';
        case 403:
            return 'Anda tidak memiliki akses ke halaman ini.';
        case 404:
            return 'Data tidak ditemukan.';
        case 429:
            return 'Terlalu banyak permintaan. Coba lagi sebentar lagi.';
        default:
            return 'Terjadi kesalahan pada server. Coba lagi nanti.';
    }
}

/**
 * Compares semver strings; true when `current` is older than `minimum`.
 */
export function isOlder(current: string, minimum: string): boolean {
    const a = current.split('.').map(Number);
    const b = minimum.split('.').map(Number);

    for (let i = 0; i < 3; i++) {
        const x = a[i] ?? 0;
        const y = b[i] ?? 0;

        if (x !== y) {
            return x < y;
        }
    }

    return false;
}
