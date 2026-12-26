import { useSyncExternalStore } from 'react';

export type IslandKind = 'success' | 'info' | 'warning' | 'error' | 'news';

export type News = {
    id: string;
    title: string;
    text: string;
    onOpen: () => void;
    onRead: () => void;
};

export type IslandMessage = {
    id: number;
    text: string;
    kind: IslandKind;
    /** Notifications, newest first: they share the island. */
    news: News[];
    /** When it came up, so a new page goes on where the last one was. */
    since: number;
    /** When its words went; news then flies into the bell. */
    left: number | null;
};

/** From the words going until the drop is back in the bar. */
const LEAVING = { feedback: 850, news: 1500 };
const NEWS_STAYS = 4200;

let current: IslandMessage | null = null;
let waiting: News[] = [];
let held = false;
let timer: number | undefined;
let count = 0;
let places = 0;
let onArrive: (count: number, landed: boolean) => void = () => undefined;
const listeners = new Set<() => void>();

const tell = () => listeners.forEach((listener) => listener());

function later(action: () => void, delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(action, delay);
}

/** Counts what the island showed; only once, whoever says it first. */
function settle(landed: boolean) {
    if (current && current.news.length > 0) {
        const { length } = current.news;
        current = { ...current, news: [] };
        onArrive(length, landed);
    }
}

export const newsLanded = () => settle(true);

export function whenNewsArrives(
    listener: (count: number, landed: boolean) => void,
) {
    onArrive = listener;
}

function next() {
    settle(false);
    held = false;
    current = null;

    if (waiting.length > 0) {
        const news = waiting;
        waiting = [];
        show({ text: '', kind: 'news', news }, NEWS_STAYS);

        return;
    }

    window.clearTimeout(timer);
    tell();
}

function show(
    message: Pick<IslandMessage, 'text' | 'kind' | 'news'>,
    stays: number,
) {
    settle(false);
    held = false;
    current = { ...message, id: ++count, since: Date.now(), left: null };
    later(leave, stays);
    tell();
}

function leave() {
    if (!current) {
        return;
    }

    current = { ...current, left: Date.now() };
    later(next, current.kind === 'news' ? LEAVING.news : LEAVING.feedback);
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

    show(
        { text, kind, news: [] },
        // Long enough to read it, longer when something went wrong.
        Math.min(8000, 2000 + text.length * 45) +
            (kind === 'error' || kind === 'warning' ? 1500 : 0),
    );

    return true;
}

/** New notifications join the ones being shown, or wait for feedback to go. */
export function newsInIsland(news: News[]) {
    if (!current) {
        show({ text: '', kind: 'news', news }, NEWS_STAYS);
    } else if (current.kind === 'news' && current.left === null) {
        current = { ...current, news: [...news, ...current.news] };

        if (!held) {
            later(leave, NEWS_STAYS);
        }

        tell();
    } else {
        waiting = [...news, ...waiting];
    }
}

/** Read or opened from the island itself. */
export function dropNews(id: string) {
    if (!current?.news.some((item) => item.id === id)) {
        return;
    }

    current = {
        ...current,
        news: current.news.filter((item) => item.id !== id),
    };
    onArrive(1, false);

    if (current.news.length === 0) {
        leave();
    } else {
        tell();
    }
}

/** Stays while someone looks at it. */
export function holdIsland() {
    if (current && current.left === null) {
        held = true;
        window.clearTimeout(timer);
    }
}

export function releaseIsland(delay = 1400) {
    if (held && current && current.left === null) {
        held = false;
        later(leave, delay);
    }
}

export const hideIsland = () => {
    if (current?.left === null) {
        leave();
    }
};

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
