import { useSyncExternalStore } from 'react';

import { playDrop } from './sound';
import type { InboxItem } from './types';

export type IslandKind = 'success' | 'error' | 'news';

export type IslandMessage = {
    id: number;
    kind: IslandKind;
    text: string;
    /** New notifications, newest first; they share the island. */
    news: InboxItem[];
    leaving: boolean;
};

/** Milliseconds from its words going until it is gone. */
export const LEAVES = 900;

let current: IslandMessage | null = null;
let waiting: InboxItem[] = [];
let last = { text: '', at: 0 };
let timer: ReturnType<typeof setTimeout> | undefined;
let count = 0;
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

function later(action: () => void, delay: number) {
    clearTimeout(timer);
    timer = setTimeout(action, delay);
}

function show(
    message: Pick<IslandMessage, 'kind' | 'text' | 'news'>,
    stays: number,
) {
    current = { ...message, id: ++count, leaving: false };
    later(hideIsland, stays);
    tell();
    playDrop();
}

function next() {
    current = null;

    if (waiting.length > 0) {
        const news = waiting;
        waiting = [];
        show({ kind: 'news', text: '', news }, 4200);
    } else {
        tell();
    }
}

/** Feedback ("Tersimpan.") at the top of the screen. */
export function showInIsland(
    text: string,
    kind: Exclude<IslandKind, 'news'> = 'success',
) {
    // The answer of the server and the page that shows it say the same.
    if (text === last.text && Date.now() - last.at < 2500) return;

    last = { text, at: Date.now() };
    show(
        { kind, text, news: [] },
        Math.min(8000, 2200 + text.length * 45) + (kind === 'error' ? 1500 : 0),
    );
}

/** New notifications join the ones being shown, or wait for feedback to go. */
export function newsInIsland(news: InboxItem[]) {
    if (!current) {
        show({ kind: 'news', text: '', news }, 4200);
    } else if (current.kind === 'news' && !current.leaving) {
        current = { ...current, news: [...news, ...current.news] };
        later(hideIsland, 4200);
        tell();
    } else {
        waiting = [...news, ...waiting];
    }
}

export function hideIsland() {
    if (!current || current.leaving) return;

    current = { ...current, leaving: true };
    later(next, LEAVES);
    tell();
}

export const useIsland = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => current,
        () => null,
    );
