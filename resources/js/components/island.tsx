import { usePage } from '@inertiajs/react';
import { Bell, Check, CircleAlert, Info, TriangleAlert } from 'lucide-react';
import {
    type CSSProperties,
    type PointerEvent,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    dropNews,
    hideIsland,
    holdIsland,
    type IslandKind,
    type IslandMessage,
    type News,
    newsLanded,
    releaseIsland,
    showInIsland,
    useIsland,
} from '@/lib/island';
import { cn } from '@/lib/utils';

const looks: Record<IslandKind, { icon: typeof Check; className: string }> = {
    success: { icon: Check, className: 'text-[#2f9e56] dark:text-[#6fdc93]' },
    info: { icon: Info, className: 'text-primary' },
    warning: {
        icon: TriangleAlert,
        className: 'text-[#b86e00] dark:text-[#ffc266]',
    },
    error: {
        icon: CircleAlert,
        className: 'text-[#d64541] dark:text-[#ff8f88]',
    },
    news: { icon: Bell, className: 'text-flame' },
};

/** Each notice of the server is shown once, also after going back to it. */
let lastNotice: string | null = null;

/**
 * A thin bar that waits at the top of the header. Feedback and new
 * notifications swell out of it as a capsule of glass, like the Dynamic
 * Island, and draw together into it again; with more of them, or under the
 * pointer, the capsule and the header grow too.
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
            className="island-place pointer-events-none absolute inset-x-2 top-1.5 z-10 flex justify-center"
        >
            <span aria-hidden className="island-bar" />
            {message && <Capsule key={message.id} message={message} />}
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
        newsLanded();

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

    drops[0].addEventListener('finish', newsLanded);
}

/** Height of the island with one line, in px. */
const LINE = 52;
/** Most notifications in it: as it comes up, and while it is looked at. */
const ROWS = { small: 3, large: 6 };

function Capsule({ message }: { message: IslandMessage }) {
    // Every page draws the bar anew: go on where the last one was.
    const [elapsed] = useState(() => Date.now() - message.since);
    const [gone] = useState(() =>
        message.left === null ? 0 : Date.now() - message.left,
    );
    const [large, setLarge] = useState(false);
    const [height, setHeight] = useState(LINE);
    const [overBell, setOverBell] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const words = useRef<HTMLDivElement>(null);
    const settled = useRef<number | undefined>(undefined);
    const leaving = message.left !== null;
    const isNews = message.kind === 'news';
    // Kept while it leaves: the list is emptied when the bell has it.
    const [news, setNews] = useState(message.news);

    if (!leaving && news !== message.news) {
        setNews(message.news);
    }

    // As tall as its words, and the header with it.
    useLayoutEffect(() => {
        const content = words.current;
        const room = box.current?.closest<HTMLElement>('[data-island-room]');

        if (!content || !room) {
            return;
        }

        const fit = () => {
            const tall = leaving ? LINE : Math.max(LINE, content.scrollHeight);
            setHeight(tall);
            room.style.setProperty('--island-grow', `${tall - LINE}px`);
            window.clearTimeout(settled.current);

            // Plain while it is tall: a lens of that size is too much work.
            if (tall > LINE) {
                room.dataset.grown = '';
            } else {
                settled.current = window.setTimeout(
                    () => delete room.dataset.grown,
                    660,
                );
            }
        };
        const observer = new ResizeObserver(fit);
        observer.observe(content);
        fit();

        return () => {
            observer.disconnect();
            room.style.setProperty('--island-grow', '0px');
        };
    }, [leaving]);

    // Starts and ends exactly as large as the waiting bar.
    useLayoutEffect(() => {
        const drop = box.current;
        const bar = drop?.parentElement?.querySelector('.island-bar');
        const bell = document
            .getElementById('notification-bell')
            ?.getBoundingClientRect();
        const parent = drop?.offsetParent?.getBoundingClientRect();

        if (drop && bar && parent) {
            drop.style.setProperty(
                '--island-from',
                `${bar.getBoundingClientRect().width}px`,
            );
            setOverBell(
                !!bell &&
                    parent.left + drop.offsetLeft + drop.offsetWidth >
                        bell.left - 4,
            );
        }
    }, []);

    // Controls of the header it lies over fade: glass over icons is noise.
    useLayoutEffect(() => {
        const drop = box.current;
        const room = drop?.closest('[data-island-room]');

        if (!drop || !room || leaving) {
            return;
        }

        const own = drop.getBoundingClientRect();
        const under = [
            ...room.querySelectorAll<HTMLElement>('a, button, p, h1, img'),
        ].filter((item) => {
            const r = item.getBoundingClientRect();

            return (
                !drop.contains(item) &&
                r.width > 0 &&
                r.right > own.left - 4 &&
                r.left < own.right + 4
            );
        });
        under.forEach((item) => (item.dataset.under = ''));

        return () => under.forEach((item) => delete item.dataset.under);
    }, [leaving]);

    const flies = isNews && leaving && message.news.length > 0;

    useEffect(() => {
        if (flies) {
            swim(
                words.current?.querySelector('.island-news') ?? null,
                box.current?.closest('[data-island-room]') ?? null,
            );
        }
    }, [flies]);

    const look = () => {
        setLarge(true);
        holdIsland();
    };
    const lookAway = () => {
        setLarge(false);
        releaseIsland();
    };
    const mouse = (action: () => void) => (event: PointerEvent) => {
        if (event.pointerType === 'mouse') {
            action();
        }
    };
    const rows = news.slice(0, large ? ROWS.large : ROWS.small);
    const more = news.length - rows.length;

    return (
        <div
            ref={box}
            data-leaving={leaving ? '' : undefined}
            onPointerEnter={mouse(look)}
            onPointerLeave={mouse(lookAway)}
            onFocus={look}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                    lookAway();
                }
            }}
            className={cn(
                'island pointer-events-auto relative max-w-full',
                isNews ? 'w-lg' : 'sm:max-w-md lg:max-w-lg',
            )}
            style={
                {
                    height,
                    '--island-in': `${-elapsed}ms`,
                    '--island-words': `${-gone}ms`,
                    // News flies off first and then the drop shrinks; where
                    // it lies over the bell it makes room at once.
                    '--island-out': `${(isNews && !overBell ? 660 : 40) - gone}ms`,
                } as CSSProperties
            }
        >
            <span aria-hidden className="island-glass" data-kind={message.kind}>
                <span className="island-body">
                    <span className="island-sheen" />
                </span>
            </span>
            <div className="island-clip">
                <div ref={words} className="island-text">
                    {isNews ? (
                        <>
                            {rows.map((item, index) => (
                                <NewsRow
                                    key={item.id}
                                    item={item}
                                    large={large}
                                    single={news.length === 1}
                                    hidden={leaving && index === 0}
                                    onLook={look}
                                />
                            ))}
                            {more > 0 && (
                                <p className="pr-5 pb-3 pl-[3.25rem] text-xs text-foreground/70">
                                    +{more} lainnya
                                </p>
                            )}
                        </>
                    ) : (
                        <Feedback message={message} large={large} />
                    )}
                </div>
            </div>
        </div>
    );
}

function Feedback({
    message,
    large,
}: {
    message: IslandMessage;
    large: boolean;
}) {
    const { icon: Icon, className } = looks[message.kind];

    return (
        <button
            type="button"
            onClick={hideIsland}
            title="Tutup"
            className="flex min-h-13 w-full items-center justify-center gap-2.5 py-2 pr-5 pl-4 text-left outline-none"
        >
            <span
                className={cn(
                    'island-sign grid size-6 shrink-0 place-items-center',
                    className,
                )}
            >
                <Icon className="size-5" strokeWidth={2.25} />
            </span>
            <span
                className={cn(
                    'text-sm leading-snug font-medium',
                    !large && 'line-clamp-2',
                )}
            >
                {message.text}
            </span>
        </button>
    );
}

function NewsRow({
    item,
    large,
    single,
    hidden,
    onLook,
}: {
    item: News;
    large: boolean;
    single: boolean;
    hidden: boolean;
    onLook: () => void;
}) {
    const { icon: Icon, className } = looks.news;

    return (
        <div className="island-row flex min-h-13 items-center gap-3 py-2 pr-3 pl-3">
            <span
                className={cn(
                    'island-news grid size-7 shrink-0 place-items-center self-start',
                    'mt-1',
                    className,
                    hidden && 'invisible',
                )}
            >
                <Icon className="size-5" strokeWidth={2.25} />
            </span>
            <button
                type="button"
                onClick={() => {
                    // A finger has no hover: the first tap shows it all.
                    if (!large) {
                        onLook();

                        return;
                    }

                    dropNews(item.id);
                    item.onOpen();
                }}
                className="min-w-0 flex-1 rounded-md text-left leading-tight outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
                <span className="block truncate text-sm font-semibold">
                    {item.title}
                </span>
                <span
                    className={cn(
                        'mt-0.5 block text-xs leading-snug text-foreground/70',
                        large
                            ? single
                                ? 'line-clamp-5'
                                : 'line-clamp-2'
                            : 'truncate',
                    )}
                >
                    {item.text}
                </span>
            </button>
            {large && (
                <button
                    type="button"
                    onClick={() => {
                        dropNews(item.id);
                        item.onRead();
                    }}
                    className="island-read shrink-0 rounded-full bg-foreground/10 px-3 py-1.5 text-xs font-semibold transition-colors outline-none hover:bg-foreground/20 focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                    Read
                </button>
            )}
        </div>
    );
}
