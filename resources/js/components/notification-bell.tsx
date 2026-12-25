import { router } from '@inertiajs/react';
import { Bell, BellOff } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

type Item = {
    id: string;
    title: string;
    body: string;
    href: string | null;
    read: boolean;
    createdAt: string | null;
};

type State = { items: Item[]; unread: number; loaded: boolean };

/*
 * One shared inbox for the whole tab: the header is drawn again on every
 * page, so the data lives here and is fetched every 30 seconds while the
 * tab is visible.
 */
let state: State = { items: [], unread: 0, loaded: false };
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
    timer = window.setInterval(() => void load(), 30_000);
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

/**
 * Bell in the admin header with the number of unread notifications. A new
 * notification first shows at the top of the page for 5 seconds, then
 * shrinks and flies into the bell, and only then is it counted. Opening
 * the list reads nothing; clicking one notification marks it read and
 * goes to its page.
 */
export function NotificationBell() {
    const inbox = useSyncExternalStore(
        subscribe,
        () => state,
        () => state,
    );
    const bell = useRef<HTMLButtonElement>(null);
    const [flying, setFlying] = useState<Item[]>([]);
    const [bump, setBump] = useState(false);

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
            setFlying((current) => [...current, ...fresh.slice(0, 3)]);
        }
    }, [inbox]);

    const shown = Math.max(0, inbox.unread - flying.length);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        ref={bell}
                        variant="ghost"
                        size="icon"
                        className={cn(
                            'relative size-9 rounded-full',
                            bump && 'animate-[bell-bump_0.5s_ease-out]',
                        )}
                        aria-label={
                            shown > 0
                                ? `Notifikasi, ${shown} belum dibaca`
                                : 'Notifikasi'
                        }
                    >
                        <Bell className="size-[18px]" />
                        {shown > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#ff3b30] px-1 text-[11px] leading-none font-semibold text-white tabular-nums ring-2 ring-background">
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
                    <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
                        <p className="text-sm font-semibold">Notifikasi</p>
                        {inbox.unread > 0 && (
                            <p className="text-xs text-muted-foreground">
                                {inbox.unread} belum dibaca
                            </p>
                        )}
                    </div>
                    {inbox.items.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 px-6 pt-4 pb-8 text-center text-sm text-muted-foreground">
                            <BellOff className="size-6" />
                            Belum ada notifikasi.
                        </div>
                    ) : (
                        <ul className="max-h-[min(28rem,70vh)] overflow-y-auto p-1.5 pt-0">
                            {inbox.items.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => open(item)}
                                        className="flex w-full gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06] focus-visible:outline-none"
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
                                                {!item.read &&
                                                    ' · Belum dibaca'}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>

            {flying.length > 0 &&
                createPortal(
                    <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-4">
                        {flying.map((item, index) => (
                            <FlyingCard
                                key={item.id}
                                item={item}
                                delay={index * 400}
                                target={bell}
                                onArrive={() => {
                                    setFlying((current) =>
                                        current.filter(
                                            (entry) => entry.id !== item.id,
                                        ),
                                    );
                                    setBump(true);
                                    window.setTimeout(
                                        () => setBump(false),
                                        500,
                                    );
                                }}
                            />
                        ))}
                    </div>,
                    document.body,
                )}
        </>
    );
}

/** A new notification: shown for 5 seconds, then flown into the bell. */
function FlyingCard({
    item,
    delay,
    target,
    onArrive,
}: {
    item: Item;
    delay: number;
    target: React.RefObject<HTMLButtonElement | null>;
    onArrive: () => void;
}) {
    const card = useRef<HTMLButtonElement>(null);
    const [style, setStyle] = useState<React.CSSProperties>({});
    const arrived = useRef(onArrive);
    arrived.current = onArrive;

    useEffect(() => {
        const fly = window.setTimeout(() => {
            const from = card.current?.getBoundingClientRect();
            const to = target.current?.getBoundingClientRect();

            if (!from || !to) {
                arrived.current();

                return;
            }

            const dx = to.left + to.width / 2 - (from.left + from.width / 2);
            const dy = to.top + to.height / 2 - (from.top + from.height / 2);
            setStyle({
                transform: `translate(${dx}px, ${dy}px) scale(0.06)`,
                opacity: 0.2,
                transition:
                    'transform 650ms cubic-bezier(0.55, 0, 0.3, 1), opacity 650ms ease-in',
            });
        }, 5000 + delay);
        const done = window.setTimeout(() => arrived.current(), 5700 + delay);

        return () => {
            window.clearTimeout(fly);
            window.clearTimeout(done);
        };
    }, [delay, target]);

    return (
        <button
            ref={card}
            type="button"
            onClick={() => open(item)}
            style={style}
            className="notification-fly pointer-events-auto flex w-full max-w-md origin-center animate-[notification-in_0.45s_cubic-bezier(0.2,0.9,0.3,1.2)] items-start gap-3 rounded-[1.4rem] px-4 py-3 text-left"
        >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-flame text-white">
                <Bell className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                    {item.title}
                </span>
                {item.body && (
                    <span className="line-clamp-2 block text-xs text-muted-foreground">
                        {item.body}
                    </span>
                )}
            </span>
        </button>
    );
}
