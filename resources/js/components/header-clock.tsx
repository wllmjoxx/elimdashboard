import { useEffect, useState } from 'react';

const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
});
const date = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
});

/** Live clock for the top bar, ticking every 15 seconds. */
export function HeaderClock() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 15_000);

        return () => window.clearInterval(id);
    }, []);

    return (
        <div
            className="hidden items-baseline gap-2 rounded-full bg-foreground/[0.06] px-4 py-2 sm:flex dark:bg-white/10"
            aria-label="Jam sekarang"
        >
            <time
                dateTime={now.toISOString()}
                className="text-sm font-semibold tabular-nums"
            >
                {time.format(now).replace('.', ':')}
            </time>
            <span className="hidden text-xs text-muted-foreground lg:inline">
                {date.format(now)}
            </span>
        </div>
    );
}
