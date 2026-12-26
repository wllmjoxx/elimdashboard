import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { glassModule } from '../../modules/liquid-glass';

import { storage } from './storage';

const KEY = 'ggp-elim.sound';
const listeners = new Set<() => void>();

function saved(): boolean {
    try {
        return (
            (Platform.OS === 'web'
                ? globalThis.localStorage?.getItem(KEY)
                : SecureStore.getItem(KEY)) !== 'off'
        );
    } catch {
        return true;
    }
}

let on = saved();

/** The drop that comes with a message at the top (Akun > Suara notifikasi). */
export function playDrop() {
    if (on) glassModule?.playDrop();
}

export function setSound(value: boolean) {
    on = value;
    listeners.forEach((listener) => listener());
    void (
        value ? storage.deleteItemAsync(KEY) : storage.setItemAsync(KEY, 'off')
    ).catch(() => undefined);

    // Hear at once what was chosen.
    playDrop();
}

export function useSound(): boolean {
    return useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => on,
        () => on,
    );
}
