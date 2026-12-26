import type { AlertButton } from 'react-native';

export type Question = {
    id: number;
    title: string;
    message?: string;
    buttons: AlertButton[];
};

let waiting: Question[] = [];
let next = 1;
const listeners = new Set<() => void>();

function change(list: Question[]) {
    waiting = list;
    listeners.forEach((listener) => listener());
}

/** Used like React Native's Alert, drawn by the app itself (Dialogs). */
export const Alert = {
    alert(title: string, message?: string, buttons?: AlertButton[]) {
        change([
            ...waiting,
            {
                id: next++,
                title,
                message,
                buttons: buttons?.length ? buttons : [{ text: 'Mengerti' }],
            },
        ]);
    },
};

export const questions = {
    first: () => waiting[0] ?? null,
    done: (id: number) => change(waiting.filter((one) => one.id !== id)),
    subscribe: (listener: () => void) => {
        listeners.add(listener);

        return () => listeners.delete(listener);
    },
};
