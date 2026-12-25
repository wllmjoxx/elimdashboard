import {
    Fragment,
    type ReactNode,
    useEffect,
    useId,
    useSyncExternalStore,
} from 'react';

// Sheets are drawn over the whole app but in the same window, so the page
// shows through their glass (a system Modal is a window of its own).

const nodes = new Map<string, ReactNode>();
const listeners = new Set<() => void>();
let snapshot: [string, ReactNode][] = [];

function changed() {
    snapshot = [...nodes.entries()];
    listeners.forEach((listener) => listener());
}

/** Shows its children in the PortalHost at the top of the app. */
export function Portal({ children }: { children: ReactNode }) {
    const id = useId();

    useEffect(() => {
        nodes.set(id, children);
        changed();
    });

    useEffect(
        () => () => {
            nodes.delete(id);
            changed();
        },
        [id],
    );

    return null;
}

export function PortalHost() {
    const entries = useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => snapshot,
        () => snapshot,
    );

    return entries.map(([id, node]) => <Fragment key={id}>{node}</Fragment>);
}
