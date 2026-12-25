import { usePage } from '@inertiajs/react';
import { Bell, Check, Info, TriangleAlert, X } from 'lucide-react';
import {
    type CSSProperties,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    hideIsland,
    newsArrived,
    type IslandKind,
    type IslandMessage,
    showInIsland,
    useIsland,
} from '@/lib/island';
import { cn } from '@/lib/utils';

const looks: Record<IslandKind, { icon: typeof Check; className: string }> = {
    success: { icon: Check, className: 'bg-[#34c759] text-white' },
    info: { icon: Info, className: 'bg-primary text-primary-foreground' },
    warning: { icon: TriangleAlert, className: 'bg-[#ff9f0a] text-black' },
    error: { icon: X, className: 'bg-[#ff3b30] text-white' },
    news: { icon: Bell, className: 'bg-flame text-white' },
};

/** Each notice of the server is shown once, also after going back to it. */
let lastNotice: string | null = null;

/**
 * A thin black bar that waits at the top of the header, like the Dynamic
 * Island. Feedback grows out of it and shrinks back into it. Only transform
 * and opacity move (app.css, "Island"), so it stays smooth on slow phones.
 */
export function Island() {
    const message = useIsland();
    const { notice } = usePage<{
        notice?: { id: string; text: string } | null;
    }>().props;

    useEffect(() => {
        if (notice && notice.id !== lastNotice) {
            lastNotice = notice.id;
            showInIsland(
                notice.text,
                /gagal|tidak (bisa|dapat)/i.test(notice.text)
                    ? 'warning'
                    : 'success',
            );
        }
    }, [notice]);

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute inset-x-2 top-1.5 z-10 flex justify-center"
        >
            <span aria-hidden className="island-bar" />
            {message && <Drop key={message.id} message={message} />}
        </div>
    );
}

/** Milliseconds the news needs to the bell. */
const FLIGHT = 760;

/**
 * The orange drop with the bell leaves the island and swims to the bell,
 * all inside the top bar. It stretches while it is fast, two smaller drops
 * follow it, and the bell rings when it lands.
 */
function swim(from: Element | null, bar: Element | null) {
    const to = document.getElementById('notification-bell');

    if (
        !from ||
        !to ||
        !bar ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        newsArrived();

        return;
    }

    const box = bar.getBoundingClientRect();
    const a = from.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const x = (r: DOMRect) => r.left + r.width / 2 - box.left;
    const y = (r: DOMRect) => r.top + r.height / 2 - box.top;
    const [dx, dy] = [x(b) - x(a), y(b) - y(a)];
    const way = Math.sign(dx) || 1;

    const drops = [28, 14, 8].map((size, index) => {
        const drop = document.createElement('span');
        drop.className = 'island-orb';
        drop.style.cssText = `width:${size}px;height:${size}px;left:${x(a) - size / 2}px;top:${y(a) - size / 2}px`;

        if (index === 0) {
            const icon = from.querySelector('svg')?.cloneNode(true);
            drop.append(...(icon ? [icon] : []));
        }

        bar.append(drop);
        const flight = drop.animate(
            [
                { transform: 'translate(0, 0) scale(1)', opacity: 1 },
                {
                    // Draws back a little first, as before a jump.
                    transform: `translate(${-way * 7}px, 1px) scale(1.08, 0.92)`,
                    opacity: 1,
                    offset: 0.18,
                    easing: 'cubic-bezier(0.5, 0, 0.2, 1)',
                },
                {
                    transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 7}px) scale(1.35, 0.72)`,
                    opacity: 1,
                    offset: 0.58,
                    easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)',
                },
                {
                    transform: `translate(${dx}px, ${dy}px) scale(0.5)`,
                    opacity: 0.15,
                },
            ],
            {
                duration: FLIGHT,
                delay: index * 55,
                easing: 'ease-in-out',
                fill: 'both',
            },
        );
        flight.onfinish = () => drop.remove();
        flight.oncancel = () => drop.remove();

        return flight;
    });

    drops[0].addEventListener('finish', newsArrived);
}

function Drop({ message }: { message: IslandMessage }) {
    // Every page draws the bar anew: go on where the last one was.
    const [elapsed] = useState(() => Date.now() - message.since);
    const news = message.kind === 'news';
    const { icon: Icon, className } = looks[message.kind];
    const box = useRef<HTMLButtonElement>(null);
    const badge = useRef<HTMLSpanElement>(null);
    const [overBell, setOverBell] = useState(false);
    // The words go first. News then flies off, and only after that the drop
    // shrinks; where it lies over the bell it makes room at once.
    const shrinks = message.stays + (news && !overBell ? 660 : 40);

    // Starts and ends exactly as wide as the waiting bar.
    useLayoutEffect(() => {
        const drop = box.current;

        if (drop) {
            const bar = drop.parentElement?.querySelector('.island-bar');
            const bell = document
                .getElementById('notification-bell')
                ?.getBoundingClientRect();
            // Its place at full size, whatever the animation does just now.
            const middle = drop.offsetParent?.getBoundingClientRect();
            const right = middle
                ? middle.left + drop.offsetLeft + drop.offsetWidth
                : 0;
            setOverBell(!!bell && right > bell.left - 4);
            drop.style.setProperty(
                '--island-from',
                String(
                    (bar?.getBoundingClientRect().width ?? 96) /
                        drop.offsetWidth,
                ),
            );
        }
    }, []);

    const flies = news && message.leaving && message.onArrive !== undefined;

    useEffect(() => {
        if (flies) {
            swim(
                badge.current,
                box.current?.closest('[data-island-room]') ?? null,
            );
        }
    }, [flies]);

    return (
        <button
            ref={box}
            type="button"
            onClick={() => {
                message.onOpen?.();
                hideIsland();
            }}
            title={message.onOpen ? 'Buka' : 'Tutup'}
            className="island pointer-events-auto relative flex h-13 max-w-full min-w-44 items-center text-white outline-none sm:max-w-md lg:max-w-lg"
            style={
                {
                    '--island-in': `${-elapsed}ms`,
                    '--island-words': `${message.stays - elapsed}ms`,
                    '--island-out': `${shrinks - elapsed}ms`,
                } as CSSProperties
            }
        >
            <span aria-hidden className="island-glass">
                <span className="island-sheen" />
            </span>
            <span className="island-text flex min-w-0 items-center gap-3 pr-5 pl-3">
                <span
                    ref={badge}
                    className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full',
                        className,
                        news && 'island-news',
                        news && message.leaving && 'invisible',
                    )}
                >
                    <Icon className="size-4" strokeWidth={2.5} />
                </span>
                {message.title ? (
                    <span className="min-w-0 text-left leading-tight">
                        <span className="block truncate text-sm font-semibold">
                            {message.title}
                        </span>
                        <span className="block truncate text-xs text-white/65">
                            {message.text}
                        </span>
                    </span>
                ) : (
                    <span className="line-clamp-2 text-left text-sm leading-snug font-medium">
                        {message.text}
                    </span>
                )}
            </span>
        </button>
    );
}
