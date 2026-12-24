import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { API_URL, authHeaders } from '@/lib/api';

/**
 * Downloads a picture made by the server (e.g. the month's schedule) and
 * opens the phone's share sheet with it, so it can go straight to a
 * WhatsApp group.
 */
export async function shareServerImage(
    path: string,
    fileName: string,
    title: string,
): Promise<void> {
    const target = new File(Paths.cache, fileName);
    const file = await File.downloadFileAsync(
        `${API_URL}/api/v1${path}`,
        target,
        { headers: authHeaders(), idempotent: true },
    );

    if (!(await Sharing.isAvailableAsync())) {
        throw new Error('Berbagi tidak tersedia di perangkat ini.');
    }

    await Sharing.shareAsync(file.uri, {
        mimeType: 'image/jpeg',
        dialogTitle: title,
        UTI: 'public.jpeg',
    });
}
