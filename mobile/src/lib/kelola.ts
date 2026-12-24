import type { ImagePickerAsset } from 'expo-image-picker';
import { Alert } from 'react-native';

import { api, ApiError } from '@/lib/api';

/**
 * Calls the admin ("Kelola") API: the website's admin pages answered as
 * JSON, so the app follows exactly the same rules.
 */
export function kelola<T>(
    path: string,
    options: {
        method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
        body?: unknown;
    } = {},
): Promise<T> {
    return api<T>(`/kelola${path}`, options);
}

export type Saved = { message: string | null };

/** A picked photo as a multipart file part. */
export function photoPart(asset: ImagePickerAsset): Blob {
    return {
        uri: asset.uri,
        name: asset.fileName ?? 'foto.jpg',
        type: asset.mimeType ?? 'image/jpeg',
    } as unknown as Blob;
}

/** Asks before something that cannot be undone. */
export function confirm(
    title: string,
    message: string,
    action: string,
    onYes: () => void,
) {
    Alert.alert(title, message, [
        { text: 'Batal', style: 'cancel' },
        { text: action, style: 'destructive', onPress: onYes },
    ]);
}

export function errorText(error: unknown): string | null {
    if (!error) return null;

    return error instanceof ApiError || error instanceof Error
        ? error.message
        : 'Terjadi kesalahan.';
}
