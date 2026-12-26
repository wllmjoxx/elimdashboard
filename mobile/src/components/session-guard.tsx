import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSession } from '@/lib/session';

/** Pages that have nothing to show without an account. */
const OWN =
    /^\/(akses|pelayan|staf|kelola|tim|jadwal-tim|kpi|dasbor|profil|profil-pelayan|pelayanan|riwayat-doa|riwayat-pelayanan)(\/|$)/;

/**
 * When a session ends (staff after half an hour away), the page behind it
 * would wait for its data for ever: go to Masuk, and back after that.
 */
export function SessionGuard() {
    const { ready, user } = useSession();
    const path = usePathname();
    const had = useRef(false);

    useEffect(() => {
        if (user) {
            had.current = true;
        } else if (ready && had.current) {
            had.current = false;

            if (OWN.test(path)) router.replace('/masuk');
        }
    }, [ready, user, path]);

    return null;
}
