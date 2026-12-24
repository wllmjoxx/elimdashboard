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

/**
 * Picks one picture and scales it to at most `width` px wide, so phone
 * photos fit the upload limits. Returns null when nothing was picked.
 */
export async function pickPicture(
    width: number,
    options: { aspect?: [number, number]; png?: boolean } = {},
): Promise<{ part: Blob; uri: string } | null> {
    const ImagePicker = await import('expo-image-picker');
    const { manipulateAsync, SaveFormat } =
        await import('expo-image-manipulator');
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: !!options.aspect,
        aspect: options.aspect,
        quality: 1,
    });
    const asset = result.canceled ? null : result.assets[0];
    if (!asset) return null;
    const out = await manipulateAsync(
        asset.uri,
        asset.width > width ? [{ resize: { width } }] : [],
        options.png
            ? { format: SaveFormat.PNG }
            : { format: SaveFormat.JPEG, compress: 0.85 },
    );
    const name = options.png ? 'gambar.png' : 'gambar.jpg';

    return {
        uri: out.uri,
        part: {
            uri: out.uri,
            name,
            type: options.png ? 'image/png' : 'image/jpeg',
        } as unknown as Blob,
    };
}
