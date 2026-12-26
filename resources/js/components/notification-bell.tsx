import { router } from '@inertiajs/react';
import { Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { setSound, useSound } from '@/lib/island-sound';
import { newsInIsland, whenNewsArrives } from '@/lib/island';
import { cn } from '@/lib/utils';

type Item = {
    id: string;
    title: string;
    body: string;
    href: string | null;
    read: boolean;
    createdAt: string | null;
};

type State = {
    items: Item[];
    unread: number;
    loaded: boolean;
    /** On their way through the island; counted once they arrive. */
    flying: number;
    /** Grows with every arrival: the bell rings. */
    rings: number;
};

/*
 * One shared inbox for the whole tab: the header is drawn again on every
 * page, so the data lives here and is fetched every 10 seconds while the
 * tab is visible: warnings about an attack should not wait.
 */
let state: State = {
    items: [],
    unread: 0,
    loaded: false,
    flying: 0,
    rings: 0,
};
const listeners = new Set<() => void>();
let timer: number | undefined;

const SEEN_KEY = 'ggp.notifications.seen';

function setState(next: Partial<State>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    start();

    return () => {
        listeners.delete(listener);
    };
}

function csrf(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

async function load() {
    if (document.visibilityState === 'hidden') {
        return;
    }

    try {
        const response = await fetch('/notifikasi', {
            // The page asks by itself: an idle staff session still ends.
            headers: { Accept: 'application/json', 'X-Background': '1' },
            credentials: 'same-origin',
        });

        if (!response.ok) {
            return;
        }

        const body = (await response.json()) as {
            data: Item[];
            unread: number;
        };
        setState({ items: body.data, unread: body.unread, loaded: true });
    } catch {
        // Offline for a moment: try again on the next tick.
    }
}

function start() {
    if (timer !== undefined || typeof window === 'undefined') {
        return;
    }

    void load();
    timer = window.setInterval(() => void load(), 10_000);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
            void load();
        }
    });
}

async function markRead(id: string) {
    const item = state.items.find((entry) => entry.id === id);

    if (!item || item.read) {
        return;
    }

    setState({
        items: state.items.map((entry) =>
            entry.id === id ? { ...entry, read: true } : entry,
        ),
        unread: Math.max(0, state.unread - 1),
    });

    try {
        const response = await fetch(`/notifikasi/${id}/baca`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-XSRF-TOKEN': csrf(),
                'X-Requested-With': 'XMLHttpRequest',
            },
        });

        if (response.ok) {
            setState({
                unread: ((await response.json()) as { unread: number }).unread,
            });
        }
    } catch {
        // Kept as read here; the next refresh brings the true count.
    }
}

function readSeen(): Set<string> | null {
    try {
        const raw = localStorage.getItem(SEEN_KEY);

        return raw ? new Set(JSON.parse(raw) as string[]) : null;
    } catch {
        return null;
    }
}

function writeSeen(ids: Iterable<string>) {
    try {
        localStorage.setItem(SEEN_KEY, JSON.stringify([...ids].slice(-200)));
    } catch {
        // Private mode: new ones simply fly in once per visit.
    }
}

const timeFormat = new Intl.RelativeTimeFormat('id-ID', { numeric: 'auto' });

function ago(iso: string | null): string {
    if (!iso) {
        return '';
    }

    const minutes = Math.round((new Date(iso).getTime() - Date.now()) / 60_000);

    if (Math.abs(minutes) < 60) {
        return timeFormat.format(minutes, 'minute');
    }

    const hours = Math.round(minutes / 60);

    if (Math.abs(hours) < 24) {
        return timeFormat.format(hours, 'hour');
    }

    return timeFormat.format(Math.round(hours / 24), 'day');
}

function open(item: Item) {
    void markRead(item.id);

    if (item.href) {
        router.visit(item.href);
    }
}

/** They come up in the island; the bell counts them once they land. */
function announce(fresh: Item[]) {
    setState({ flying: state.flying + fresh.length });
    newsInIsland(
        fresh.map((item) => ({
            id: item.id,
            title: item.title,
            text: item.body,
            onOpen: () => open(item),
            onRead: () => void markRead(item.id),
        })),
    );
}

whenNewsArrives((count, landed) =>
    setState({
        flying: Math.max(0, state.flying - count),
        rings: state.rings + (landed ? 1 : 0),
    }),
);

async function markAllRead() {
    setState({
        items: state.items.map((entry) => ({ ...entry, read: true })),
        unread: 0,
    });

    try {
        await fetch('/notifikasi/baca', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-XSRF-TOKEN': csrf(),
                'X-Requested-With': 'XMLHttpRequest',
            },
        });
    } catch {
        // The next refresh brings the true count.
    }
}

/**
 * Bell in the admin header with the number of unread notifications. A new
 * notification first shows in the island in the middle of the bar, then
 * swims into the bell, and only then is it counted. Opening
 * the list reads nothing; clicking one notification marks it read and
 * goes to its page.
 */
export function NotificationBell() {
    const inbox = useSyncExternalStore(
        subscribe,
        () => state,
        () => state,
    );

    // New unread notifications that this browser has not shown yet.
    useEffect(() => {
        if (!inbox.loaded) {
            return;
        }

        const seen = readSeen();
        const ids = inbox.items.map((item) => item.id);

        if (seen === null) {
            // First visit: what is already there is old news.
            writeSeen(ids);

            return;
        }

        const fresh = inbox.items.filter(
            (item) => !item.read && !seen.has(item.id),
        );

        if (fresh.length > 0) {
            fresh.forEach((item) => seen.add(item.id));
            writeSeen(seen);
            announce(fresh);
        }
    }, [inbox]);

    const sound = useSound();
    const shown = Math.max(0, inbox.unread - inbox.flying);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        id="notification-bell"
                        variant="ghost"
                        size="icon"
                        className="relative size-9 rounded-full"
                        aria-label={
                            shown > 0
                                ? `Notifikasi, ${shown} belum dibaca`
                                : 'Notifikasi'
                        }
                    >
                        {inbox.rings > 0 && (
                            <span
                                key={`ripple-${inbox.rings}`}
                                aria-hidden
                                className="bell-ripple"
                            />
                        )}
                        <Bell
                            key={`bell-${inbox.rings}`}
                            className={cn(
                                'size-[18px]',
                                inbox.rings > 0 && 'bell-rings',
                            )}
                        />
                        {shown > 0 && (
                            <span
                                key={`count-${inbox.rings}`}
                                className={cn(
                                    inbox.rings > 0 && 'bell-count',
                                    'absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#ff3b30] px-1 text-[11px] leading-none font-semibold text-white tabular-nums ring-2 ring-background',
                                )}
                            >
                                {shown > 99 ? '99+' : shown}
                            </span>
                        )}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    sideOffset={8}
                    className="w-[min(24rem,calc(100vw-2rem))] p-0"
                >
                    <div className="flex min-h-12 items-center justify-between gap-3 px-4 pt-2 pb-1">
                        <p className="text-sm font-semibold">
                            Notifikasi
                            {inbox.unread > 0 && (
                                <span className="ml-2 font-normal text-muted-foreground tabular-nums">
                                    {inbox.unread}
                                </span>
                            )}
                        </p>
                        <div className="flex items-center gap-1">
                            {inbox.unread > 0 && (
                                <button
                                    type="button"
                                    onClick={() => void markAllRead()}
                                    className="rounded-full px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                >
                                    Read all
                                </button>
                            )}
                            <button
                                type="button"
                                aria-pressed={sound}
                                aria-label="Suara notifikasi"
                                title={
                                    sound ? 'Matikan suara' : 'Nyalakan suara'
                                }
                                onClick={() => setSound(!sound)}
                                className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                                {sound ? (
                                    <Volume2 className="size-4" />
                                ) : (
                                    <VolumeX className="size-4" />
                                )}
                            </button>
                        </div>
                    </div>
                    {inbox.items.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 px-6 pt-4 pb-8 text-center text-sm text-muted-foreground">
                            <BellOff className="size-6" />
                            Belum ada notifikasi.
                        </div>
                    ) : (
                        <ul className="max-h-[min(28rem,70vh)] overflow-y-auto p-1.5 pt-0">
                            {inbox.items.map((item) => (
                                <li
                                    key={item.id}
                                    className="flex items-center rounded-xl transition-colors focus-within:bg-foreground/[0.06] hover:bg-foreground/[0.06]"
                                >
                                    <button
                                        type="button"
                                        onClick={() => open(item)}
                                        className="flex min-w-0 flex-1 gap-3 px-2.5 py-2.5 text-left focus-visible:outline-none"
                                    >
                                        <span
                                            aria-hidden
                                            className={cn(
                                                'mt-1.5 size-2 shrink-0 rounded-full',
                                                item.read
                                                    ? 'bg-transparent'
                                                    : 'bg-[#0a84ff]',
                                            )}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span
                                                className={cn(
                                                    'block text-sm leading-snug',
                                                    item.read
                                                        ? 'text-muted-foreground'
                                                        : 'font-semibold',
                                                )}
                                            >
                                                {item.title}
                                            </span>
                                            {item.body && (
                                                <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                                                    {item.body}
                                                </span>
                                            )}
                                            <span className="mt-1 block text-[11px] text-muted-foreground/80">
                                                {ago(item.createdAt)}
                                            </span>
                                        </span>
                                    </button>
                                    {!item.read && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                void markRead(item.id)
                                            }
                                            className="mr-2.5 shrink-0 rounded-full bg-foreground/[0.07] px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-foreground/[0.13] focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                                        >
                                            Read
                                        </button>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </>
    );
}
