import { useQuery } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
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
 * Where a portal starts in the app. Staff tools live in the Akun tab.
 */
export function portalHome(portal: PortalKey) {
    switch (portal) {
        case 'pelayanan':
            return '/pelayan' as const;
        case 'staf':
            return '/akun' as const;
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

    useEffect(() => {
        if (!ready || restored) {
            return;
        }

        setRestored(true);

        if (!user) {
            return;
        }

        void SecureStore.getItemAsync(PORTAL_KEY).then((saved) => {
            if (
                saved === 'pelayanan' ||
                saved === 'staf' ||
                saved === 'jemaat'
            ) {
                setPortal(saved);

                if (saved === 'pelayanan') {
                    router.replace('/pelayan');
                }
            }
        });
    }, [ready, restored, user]);

    useEffect(() => {
        if (ready && !user) {
            setPortal(null);
            void SecureStore.deleteItemAsync(PORTAL_KEY);
        }
    }, [ready, user]);

    const choose = useCallback(async (next: PortalKey) => {
        setPortal(next);
        await SecureStore.setItemAsync(PORTAL_KEY, next);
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
