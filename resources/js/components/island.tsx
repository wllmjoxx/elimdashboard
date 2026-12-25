import { usePage } from '@inertiajs/react';
import { Check, Info, TriangleAlert, X } from 'lucide-react';
import {
    type CSSProperties,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import {
    hideIsland,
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

function Drop({ message }: { message: IslandMessage }) {
    // Every page draws the bar anew: go on where the last one was.
    const [elapsed] = useState(() => Date.now() - message.since);
    const { icon: Icon, className } = looks[message.kind];
    const box = useRef<HTMLButtonElement>(null);

    // Starts and ends exactly as wide as the waiting bar.
    useLayoutEffect(() => {
        const drop = box.current;

        if (drop) {
            const bar = drop.parentElement?.querySelector('.island-bar');
            drop.style.setProperty(
                '--island-from',
                String(
                    (bar?.getBoundingClientRect().width ?? 96) /
                        drop.offsetWidth,
                ),
            );
        }
    }, []);

    return (
        <button
            ref={box}
            type="button"
            onClick={hideIsland}
            title="Tutup"
            className="island pointer-events-auto relative flex h-13 max-w-full min-w-44 items-center text-white outline-none sm:max-w-md lg:max-w-lg"
            style={
                {
                    '--island-in': `${-elapsed}ms`,
                    '--island-out': `${message.lasts - 800 - elapsed}ms`,
                } as CSSProperties
            }
        >
            <span aria-hidden className="island-glass">
                <span className="island-sheen" />
            </span>
            <span className="island-text flex min-w-0 items-center gap-3 pr-5 pl-2.5">
                <span
                    className={cn(
                        'grid size-7 shrink-0 place-items-center rounded-full',
                        className,
                    )}
                >
                    <Icon className="size-4" strokeWidth={2.75} />
                </span>
                <span className="line-clamp-2 text-left text-sm leading-snug font-medium">
                    {message.text}
                </span>
            </span>
        </button>
    );
}
