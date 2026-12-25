import { useSyncExternalStore } from 'react';

export type IslandKind = 'success' | 'info' | 'warning' | 'error';

export type IslandMessage = {
    id: number;
    text: string;
    kind: IslandKind;
    /** When it came up, so a new page goes on where the last one was. */
    since: number;
    /** Milliseconds from coming up until it is gone. */
    lasts: number;
};

let current: IslandMessage | null = null;
let timer: number | undefined;
let count = 0;
let places = 0;
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

/**
 * Feedback ("Tersimpan.") in the top bar. False when this page has no top
 * bar; the caller then shows it another way.
 */
export function showInIsland(
    text: string,
    kind: IslandKind = 'success',
): boolean {
    if (places === 0) {
        return false;
    }

    // Long enough to read it, a little longer when something went wrong.
    const lasts =
        Math.min(9000, 2800 + text.length * 45) +
        (kind === 'error' || kind === 'warning' ? 1500 : 0);

    window.clearTimeout(timer);
    current = { id: ++count, text, kind, since: Date.now(), lasts };
    timer = window.setTimeout(hideIsland, lasts);
    tell();

    return true;
}

export function hideIsland() {
    window.clearTimeout(timer);
    current = null;
    tell();
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    places++;

    return () => {
        listeners.delete(listener);
        places--;
    };
}

export const useIsland = () =>
    useSyncExternalStore(
        subscribe,
        () => current,
        () => null,
    );
