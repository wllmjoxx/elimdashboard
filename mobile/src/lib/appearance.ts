import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { storage } from './storage';

/** "auto" follows the phone. */
export type AppearanceChoice = 'auto' | 'light' | 'dark';

const KEY = 'ggp-elim.appearance';
const listeners = new Set<() => void>();

/** Read at once, so the first page already has the right colours. */
function saved(): AppearanceChoice {
    try {
        const value =
            Platform.OS === 'web'
                ? globalThis.localStorage?.getItem(KEY)
                : SecureStore.getItem(KEY);

        return value === 'light' || value === 'dark' ? value : 'auto';
    } catch {
        return 'auto';
    }
}

/** The system's own parts too: questions, the keyboard, menus. */
function tellSystem(choice: AppearanceChoice) {
    if (Platform.OS !== 'web') {
        Appearance.setColorScheme(choice === 'auto' ? 'unspecified' : choice);
    }
}

let current = saved();

if (current !== 'auto') tellSystem(current);

export function chooseAppearance(choice: AppearanceChoice) {
    current = choice;
    tellSystem(choice);
    listeners.forEach((listener) => listener());
    void (
        choice === 'auto'
            ? storage.deleteItemAsync(KEY)
            : storage.setItemAsync(KEY, choice)
    ).catch(() => undefined);
}

export function useAppearanceChoice(): AppearanceChoice {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => current,
        () => current,
    );
}

export function useIsDark(): boolean {
    const system = useColorScheme();
    const choice = useAppearanceChoice();

    return (choice === 'auto' ? system : choice) === 'dark';
}
