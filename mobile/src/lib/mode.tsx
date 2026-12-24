import { type Href, router } from 'expo-router';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useState,
} from 'react';
import { Alert } from 'react-native';

import { useSession } from './session';
import { storage } from './storage';
import type { User } from './types';

/**
 * Which side of the app is open: Jemaat (the website on the phone, no
 * sign-in needed) or Staf (the admin dashboard). Chosen on the first start
 * and remembered; switched from Pengaturan.
 */
export type AppMode = 'jemaat' | 'staf';

const MODE_KEY = 'ggp-elim.mode';

interface ModeState {
    /** null until read from the phone; 'none' when never chosen. */
    mode: AppMode | 'none' | null;
    /** Opens a side; Staf asks for sign-in first. */
    open: (mode: AppMode) => Promise<void>;
    /** Forgets the choice and shows the Jemaat/Staf screen again. */
    reset: () => Promise<void>;
}

const ModeContext = createContext<ModeState | null>(null);

/** Where a signed-in person lands in Staf mode. */
export function staffHome(user: User): Href | null {
    return user.isStaff ? '/staf' : null;
}

export function ModeProvider({ children }: { children: ReactNode }) {
    const { ready, user } = useSession();
    const [mode, setMode] = useState<AppMode | 'none' | null>(null);

    useEffect(() => {
        void storage.getItemAsync(MODE_KEY).then((saved) => {
            setMode(saved === 'jemaat' || saved === 'staf' ? saved : 'none');
        });
    }, []);

    // On start: ask once, then reopen the side used last time.
    useEffect(() => {
        if (!ready || mode === null) {
            return;
        }

        if (mode === 'none') {
            router.replace('/mulai');
        } else if (mode === 'staf') {
            const home = user ? staffHome(user) : null;
            router.replace(home ?? '/masuk');
        }
        // Only on start and when the account changes.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, mode === null, user?.id]);

    const open = useCallback(
        async (next: AppMode) => {
            if (next === 'staf' && user && !staffHome(user)) {
                Alert.alert(
                    'Belum ada akses staf',
                    'Akun ini belum punya akses staf. Minta Admin gereja memberi peran yang sesuai.',
                );

                return;
            }

            setMode(next);
            await storage.setItemAsync(MODE_KEY, next);

            if (next === 'jemaat') {
                router.replace('/');
            } else {
                router.replace((user && staffHome(user)) || '/masuk');
            }
        },
        [user],
    );

    const reset = useCallback(async () => {
        setMode('none');
        await storage.deleteItemAsync(MODE_KEY);
        router.replace('/mulai');
    }, []);

    return (
        <ModeContext.Provider value={{ mode, open, reset }}>
            {children}
        </ModeContext.Provider>
    );
}

export function useMode(): ModeState {
    const value = useContext(ModeContext);

    if (!value) {
        throw new Error('useMode must be used inside ModeProvider');
    }

    return value;
}
