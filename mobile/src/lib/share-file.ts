import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { API_URL, authHeaders } from '@/lib/api';

const kinds = {
    jpeg: { mimeType: 'image/jpeg', UTI: 'public.jpeg' },
    excel: {
        mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        UTI: 'org.openxmlformats.spreadsheetml.sheet',
    },
};

/**
 * Downloads a file made by the server (the month as a picture, an Excel
 * template) and opens the phone's share sheet with it: send it to a
 * WhatsApp group, open it in a sheet app, or save it.
 */
export async function shareServerFile(
    path: string,
    fileName: string,
    title: string,
    kind: keyof typeof kinds = 'jpeg',
): Promise<void> {
    // The server says in words why it refuses (posts not filled in yet).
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
        ...kinds[kind],
        dialogTitle: title,
    });
}
