import { useQueryClient } from '@tanstack/react-query';
import { storage } from '@/lib/storage';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
} from 'react';

import { api, getToken, setToken, setUnauthorizedHandler } from './api';
import { showInIsland } from './island';
import { registerForPush, currentPushToken } from './push';
import type { User } from './types';

const TOKEN_KEY = 'ggp-elim.token';

interface Session {
    ready: boolean;
    user: User | null;
    signIn: (token: string, user: User) => Promise<void>;
    signOut: () => Promise<void>;
    refresh: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Keeps the bearer token in the device keystore and the account in memory.
 * A 401 from any request signs the app out.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
    const queryClient = useQueryClient();
    // The token is read from the phone first: pages opened from a link would
    // otherwise ask the server as a stranger.
    const [loaded, setLoaded] = useState(false);
    const [ready, setReady] = useState(false);
    const [user, setUser] = useState<User | null>(null);

    const forget = useCallback(async () => {
        setToken(null);
        setUser(null);
        await storage.deleteItemAsync(TOKEN_KEY);
        queryClient.clear();
    }, [queryClient]);

    useEffect(() => {
        // Several requests can hear it at once: say it one time.
        setUnauthorizedHandler(() => {
            if (!getToken()) return;

            showInIsland('Sesi Anda berakhir. Masuk kembali.', 'error');
            void forget();
        });

        void (async () => {
            const saved = await storage.getItemAsync(TOKEN_KEY);

            if (saved) setToken(saved);
            setLoaded(true);

            if (saved) {
                try {
                    const me = await api<{ user: User }>('/auth/me');
                    setUser(me.user);
                } catch {
                    // Offline: keep the token and retry later; a 401 has
                    // already signed out.
                }
            }

            setReady(true);
            void registerForPush();
        })();

        return () => setUnauthorizedHandler(null);
    }, [forget]);

    const signIn = useCallback(
        async (token: string, signedIn: User) => {
            await storage.setItemAsync(TOKEN_KEY, token);
            setToken(token);
            setUser(signedIn);
            queryClient.clear();
            // Link this phone to the account for personal notifications.
            void registerForPush();
        },
        [queryClient],
    );

    const signOut = useCallback(async () => {
        try {
            await api('/auth/logout', {
                method: 'POST',
                body: { push_token: currentPushToken() },
            });
        } catch {
            // Signing out locally is what matters.
        }

        await forget();
        void registerForPush();
    }, [forget]);

    const refresh = useCallback(async () => {
        const me = await api<{ user: User }>('/auth/me');
        setUser(me.user);
    }, []);

    const value = useMemo(
        () => ({ ready, user, signIn, signOut, refresh }),
        [ready, user, signIn, signOut, refresh],
    );

    return (
        <SessionContext.Provider value={value}>
            {loaded ? children : null}
        </SessionContext.Provider>
    );
}

export function useSession(): Session {
    const session = useContext(SessionContext);

    if (!session) {
        throw new Error('useSession must be used inside SessionProvider');
    }

    return session;
}
