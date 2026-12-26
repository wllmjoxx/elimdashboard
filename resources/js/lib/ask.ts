import { useSyncExternalStore } from 'react';

export type Question = {
    text: string;
    /** On the button that goes on; the other one is always "Batal". */
    label: string;
    /** Red button: something is lost. */
    danger: boolean;
};

let current: Question | null = null;
let answer: (yes: boolean) => void = () => undefined;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

/** "Hapus …?" in the site's own dialog (ask-dialog.tsx). True to go on. */
export function ask(
    text: string,
    label = 'Hapus',
    danger = true,
): Promise<boolean> {
    answer(false);

    return new Promise((resolve) => {
        answer = resolve;
        current = { text, label, danger };
        tell();
    });
}

export function reply(yes: boolean) {
    answer(yes);
    answer = () => undefined;
    current = null;
    tell();
}

export const useQuestion = () =>
    useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => void listeners.delete(listener);
        },
        () => current,
        () => null,
    );
