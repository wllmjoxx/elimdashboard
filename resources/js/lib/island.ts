import { useSyncExternalStore } from 'react';

export type IslandKind = 'success' | 'info' | 'warning' | 'error' | 'news';

export type IslandMessage = {
    id: number;
    text: string;
    title?: string;
    kind: IslandKind;
    /** When it came up, so a new page goes on where the last one was. */
    since: number;
    /** Milliseconds until its words go; news then flies into the bell. */
    stays: number;
    leaving: boolean;
    onOpen?: () => void;
    /** News has reached the bell, or was cut short. */
    onArrive?: () => void;
};

/** Words gone, drop shrunk back into the bar. */
export const LEAVING = { feedback: 800, news: 1500 };

let current: IslandMessage | null = null;
const waiting: IslandMessage[] = [];
let timer: number | undefined;
let count = 0;
let places = 0;
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

function arrive(message: IslandMessage | null) {
    const done = message?.onArrive;

    if (message && done) {
        message.onArrive = undefined;
        done();
    }
}

/** The bell got it (or there is no bell to fly to). */
export const newsArrived = () => arrive(current);

function show(message: IslandMessage | null) {
    window.clearTimeout(timer);
    arrive(current);
    current = message && { ...message, since: Date.now() };

    if (current) {
        timer = window.setTimeout(leave, current.stays);
    }

    tell();
}

function leave() {
    if (!current) {
        return;
    }

    current = { ...current, leaving: true };
    timer = window.setTimeout(
        () => show(waiting.shift() ?? null),
        current.kind === 'news' ? LEAVING.news : LEAVING.feedback,
    );
    tell();
}

/**
 * Feedback ("Tersimpan.") in the top bar, at once. False when this page has
 * no top bar; the caller then shows it another way.
 */
export function showInIsland(
    text: string,
    kind: Exclude<IslandKind, 'news'> = 'success',
): boolean {
    if (places === 0) {
        return false;
    }

    show({
        id: ++count,
        text,
        kind,
        since: 0,
        // Long enough to read it, longer when something went wrong.
        stays:
            Math.min(8000, 2000 + text.length * 45) +
            (kind === 'error' || kind === 'warning' ? 1500 : 0),
        leaving: false,
    });

    return true;
}

/** New notifications wait for their turn, one after the other. */
export function newsInIsland(
    news: Pick<IslandMessage, 'title' | 'text' | 'onOpen' | 'onArrive'>,
) {
    waiting.push({
        ...news,
        id: ++count,
        kind: 'news',
        since: 0,
        stays: 3800,
        leaving: false,
    });

    if (!current) {
        show(waiting.shift() ?? null);
    }
}

/** Puts it away early; what waits comes next. */
export function hideIsland() {
    show(waiting.shift() ?? null);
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
