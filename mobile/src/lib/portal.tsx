import { useQuery, useQueryClient } from '@tanstack/react-query';
import { storage } from '@/lib/storage';
import { router, usePathname } from 'expo-router';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

import { api, getToken } from './api';
import { useSession } from './session';
import type { Portal, ServiceHome } from './types';

const PORTAL_KEY = 'ggp-elim.portal';
/** Set while the account has more than one access, for a slow connection. */
const CHOICE_KEY = 'ggp-elim.has-choice';
/** Longest time the start screen waits for the server. */
const PATIENCE = 5000;

type PortalKey = Portal['key'];

interface PortalState {
    portal: PortalKey | null;
    choose: (portal: PortalKey) => Promise<void>;
    /** The first page is known; until then the start screen stays. */
    placed: boolean;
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
 * Someone with more than one access is asked which one to open every time
 * the app starts; with one access it simply opens. The start screen stays
 * until that is known, so no other page shows first. The last choice is
 * remembered, to mark it and for when the phone is offline.
 */
export function PortalProvider({ children }: { children: ReactNode }) {
    const { ready, user } = useSession();
    const [portal, setPortal] = useState<PortalKey | null>(null);
    const [restored, setRestored] = useState(false);
    const pathname = usePathname();
    const queryClient = useQueryClient();
    const [placed, setPlaced] = useState(false);
    const [target, setTarget] = useState<string | null>(null);
    const going = useRef(false);
    // Asked together with the account, not after it.
    const [early] = useState(() =>
        getToken()
            ? api<ServiceHome>('/pelayanan').catch(() => null)
            : Promise.resolve(null),
    );

    // Uncovered only when the page it goes to is really there.
    useEffect(() => {
        if (target && pathname === target) {
            const frame = setTimeout(() => setPlaced(true), 60);

            return () => clearTimeout(frame);
        }
    }, [pathname, target]);

    // Whatever happens, the app opens.
    useEffect(() => {
        const timer = setTimeout(() => {
            void storage.getItemAsync(CHOICE_KEY).then((choice) => {
                if (going.current) return;

                going.current = true;

                if (choice && getToken()) {
                    setTarget('/akses');
                    router.replace('/akses');
                } else {
                    setPlaced(true);
                }
            });
        }, PATIENCE);

        return () => clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!ready || restored) {
            return;
        }

        setRestored(true);

        if (!user && !getToken()) {
            going.current = true;
            setPlaced(true);

            return;
        }

        void (async () => {
            const saved = await storage.getItemAsync(PORTAL_KEY);
            const last =
                saved === 'pelayanan' || saved === 'staf' ? saved : 'jemaat';
            setPortal(last);

            // Only when the app opened on Beranda, not on a link (for
            // example a notification) to a screen of its own.
            if (pathname !== '/') {
                going.current = true;
                setPlaced(true);

                return;
            }

            const go = (to: '/akses' | '/pelayan' | '/staf' | '/') => {
                // Too late: the app opened without waiting any longer.
                if (going.current) return;

                going.current = true;
                setTarget(to);

                if (to !== '/') router.replace(to);
            };

            const home = await early;

            if (home && user) {
                queryClient.setQueryData(['service-home', user.id], home);
                await (home.portals.length > 1
                    ? storage.setItemAsync(CHOICE_KEY, '1')
                    : storage.deleteItemAsync(CHOICE_KEY));
                go(home.portals.length > 1 ? '/akses' : '/');
            } else {
                // Offline: open the side used last time.
                go(user ? portalHome(last) : '/');
            }
        })();
    }, [ready, restored, user]);

    useEffect(() => {
        if (ready && !user) {
            setPortal(null);
            void storage.deleteItemAsync(PORTAL_KEY);
            void storage.deleteItemAsync(CHOICE_KEY);
        }
    }, [ready, user]);

    const choose = useCallback(async (next: PortalKey) => {
        setPortal(next);
        await storage.setItemAsync(PORTAL_KEY, next);
        router.replace(portalHome(next));
    }, []);

    return (
        <PortalContext.Provider value={{ portal, choose, placed }}>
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
