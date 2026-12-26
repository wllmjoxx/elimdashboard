import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { usePortal } from './portal';
import { useSession } from './session';

/** Longest wait for the first page's data once it is known. */
const PATIENCE = 4000;

/** Share of the requests made so far that have their answer. */
function answered(client: QueryClient): number {
    const queries = client
        .getQueryCache()
        .getAll()
        .filter((query) => query.isActive() || query.state.dataUpdatedAt > 0);
    const open = queries.filter(
        ({ state }) =>
            state.fetchStatus === 'fetching' &&
            state.dataUpdatedAt === 0 &&
            // Offline: the page says so itself.
            state.fetchFailureCount === 0,
    );

    return queries.length === 0 ? 1 : 1 - open.length / queries.length;
}

/**
 * How far the app is with opening, 0 to 1. Every part is something that has
 * really happened: the app itself runs, the account answered, the first
 * page is known, and then each request of that page. It never goes back.
 */
export function useStartProgress(): number {
    const { ready } = useSession();
    const { placed } = usePortal();
    const client = useQueryClient();
    const [page, setPage] = useState(0);
    const best = useRef(0);

    useEffect(() => {
        if (!placed) return;

        const look = () =>
            setPage((known) => Math.max(known, answered(client)));
        // One moment for the page to ask what it needs.
        const first = setTimeout(look, 120);
        const stop = client.getQueryCache().subscribe(() => {
            // Never set state while another component is drawing.
            setTimeout(look, 0);
        });
        const enough = setTimeout(() => setPage(1), PATIENCE);

        return () => {
            clearTimeout(first);
            clearTimeout(enough);
            stop();
        };
    }, [client, placed]);

    const now = placed ? 0.55 + 0.45 * page : ready ? 0.35 : 0.12;
    best.current = Math.max(best.current, now);

    return best.current;
}
