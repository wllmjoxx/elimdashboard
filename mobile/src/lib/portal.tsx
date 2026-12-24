import { useQuery } from '@tanstack/react-query';
import { storage } from '@/lib/storage';
import { router, usePathname } from 'expo-router';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react';

import { api } from './api';
import { useSession } from './session';
import type { Portal, ServiceHome } from './types';

const PORTAL_KEY = 'ggp-elim.portal';

type PortalKey = Portal['key'];

interface PortalState {
    portal: PortalKey | null;
    choose: (portal: PortalKey) => Promise<void>;
}

const PortalContext = createContext<PortalState | null>(null);

/**
 * Teams and portals of the signed-in person (Jemaat, Pelayanan, Staf).
 */
export function useServiceHome() {
    const { user } = useSession();

    return useQuery({
        queryKey: ['service-home', user?.id],
        queryFn: () => api<ServiceHome>('/pelayanan'),
        enabled: !!user,
        staleTime: 30_000,
    });
}

/**
 * Where a portal starts in the app.
 */
export function portalHome(portal: PortalKey) {
    switch (portal) {
        case 'pelayanan':
            return '/pelayan' as const;
        case 'staf':
            return '/staf' as const;
        default:
            return '/' as const;
    }
}

/**
 * Remembers the chosen portal on the phone and opens it again on the next
 * start, like the web asks once per sign-in.
 */
export function PortalProvider({ children }: { children: ReactNode }) {
    const { ready, user } = useSession();
    const [portal, setPortal] = useState<PortalKey | null>(null);
    const [restored, setRestored] = useState(false);
    const pathname = usePathname();

    useEffect(() => {
        if (!ready || restored) {
            return;
        }

        setRestored(true);

        if (!user) {
            return;
        }

        void storage.getItemAsync(PORTAL_KEY).then((saved) => {
            if (
                saved === 'pelayanan' ||
                saved === 'staf' ||
                saved === 'jemaat'
            ) {
                // Reopen the side used last time (the app starts on Beranda).
                setPortal(saved);

                // Only when the app opened on Beranda, not on a link
                // (for example a notification) to a screen of its own.
                if (saved !== 'jemaat' && pathname === '/') {
                    router.replace(portalHome(saved));
                }
            }
        });
    }, [ready, restored, user]);

    useEffect(() => {
        if (ready && !user) {
            setPortal(null);
            void storage.deleteItemAsync(PORTAL_KEY);
        }
    }, [ready, user]);

    const choose = useCallback(async (next: PortalKey) => {
        setPortal(next);
        await storage.setItemAsync(PORTAL_KEY, next);
        router.replace(portalHome(next));
    }, []);

    return (
        <PortalContext.Provider value={{ portal, choose }}>
            {children}
        </PortalContext.Provider>
    );
}

export function usePortal(): PortalState {
    const value = useContext(PortalContext);

    if (!value) {
        throw new Error('usePortal must be used inside PortalProvider');
    }

    return value;
}

/**
 * After sign-in: ask which access to open when the account has more than
 * one (like the website), else stay on the Jemaat side.
 */
export async function afterSignIn(): Promise<void> {
    try {
        const home = await api<ServiceHome>('/pelayanan');

        if (home.portals.length > 1) {
            router.replace('/akses');

            return;
        }
    } catch {
        // No portal list (offline or no access): Jemaat side.
    }

    if (router.canGoBack()) {
        router.back();
    } else {
        router.replace('/');
    }
}
