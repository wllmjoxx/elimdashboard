import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { API_URL } from './api';

/** The address that opens this app again; the server sends it there. */
const BACK = 'ggpelim://masuk';

const MESSAGES: Record<string, string> = {
    unknown: 'Email Google ini belum terdaftar. Silakan daftar dulu.',
    pending: 'Pendaftaran Anda masih menunggu persetujuan Admin.',
    inactive: 'Akun ini tidak aktif. Hubungi sekretariat GGP Elim.',
};

/**
 * Google's own sign-in page in the phone's browser (Google refuses to show
 * it inside an app). The server answers with a one-time code that only
 * works with the secret kept here, so another app cannot use it. Null when
 * the person closed the page.
 */
export async function askGoogle(): Promise<{
    code: string;
    verifier: string;
} | null> {
    const bytes = await Crypto.getRandomBytesAsync(32);
    const verifier = Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, '0'),
    ).join('');
    const challenge = (
        await Crypto.digestStringAsync(
            Crypto.CryptoDigestAlgorithm.SHA256,
            verifier,
            { encoding: Crypto.CryptoEncoding.BASE64 },
        )
    )
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replace(/=+$/, '');
    const result = await WebBrowser.openAuthSessionAsync(
        `${API_URL}/login/google?app=${challenge}`,
        BACK,
    );

    if (result.type !== 'success') return null;

    const answer = Linking.parse(result.url).queryParams ?? {};
    const code = answer.google;

    if (typeof code !== 'string') {
        throw new Error(
            MESSAGES[String(answer.gagal ?? '')] ??
                'Masuk dengan Google tidak selesai. Silakan coba lagi.',
        );
    }

    return { code, verifier };
}
