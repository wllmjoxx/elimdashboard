import { useSyncExternalStore } from 'react';
import drop from '@/assets/drop.mp3';

const KEY = 'ggp.island.sound';
const VOLUME = 0.45;
const listeners = new Set<() => void>();
let player: HTMLAudioElement | undefined;

function saved(): boolean {
    try {
        return localStorage.getItem(KEY) !== 'off';
    } catch {
        return true;
    }
}

let on = typeof window === 'undefined' ? true : saved();

/**
 * The soft drop that comes with a message in the island. Only in the tab
 * that is looked at, or every open tab would sound. Browsers allow it once
 * the visitor has clicked or typed on the page; before that it stays quiet.
 */
export function playDrop() {
    if (!on || document.visibilityState !== 'visible') {
        return;
    }

    player ??= new Audio(drop);
    player.volume = VOLUME;
    player.currentTime = 0;
    player.play().catch(() => undefined);
}

export function setSound(value: boolean) {
    on = value;
    listeners.forEach((listener) => listener());

    try {
        if (value) {
            localStorage.removeItem(KEY);
        } else {
            localStorage.setItem(KEY, 'off');
        }
    } catch {
        // Private mode: for this visit only.
    }

    // Hear at once what was chosen.
    playDrop();
}

export const useSound = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => on,
        () => true,
    );
