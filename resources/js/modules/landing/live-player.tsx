import {
    ExternalLink,
    Maximize,
    Minimize,
    Pause,
    Play,
    RotateCcw,
    RotateCw,
    Settings,
    Check,
    Volume2,
    VolumeX,
} from 'lucide-react';
import { router } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HeroUpcoming } from './types';
import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

/** What the YouTube player reports about the stream. */
export type LiveInfo = { title: string | null; author: string | null };

type PlayerState = {
    playing: boolean;
    muted: boolean;
    current: number;
    duration: number;
    /** When YouTube last reported the duration (it can stop updating on a live stream). */
    durationAt: number;
    /** YouTube's own word: false once the broadcast is over (a replay). */
    isLive: boolean | null;
};

const SKIP_SECONDS = 10;

function clock(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rest = String(s % 60).padStart(2, '0');

    return h > 0
        ? `${h}:${String(m).padStart(2, '0')}:${rest}`
        : `${m}:${rest}`;
}

/**
 * Live stream player: YouTube only delivers the picture and sound (its own
 * bar, title and suggestions are off); every control here is ours. Talks
 * to the embedded player with the IFrame API messages, so no extra script
 * is loaded. Seeking back works as far as YouTube keeps the stream (DVR).
 */
export function LivePlayer({
    src,
    title,
    url = null,
    onInfo,
}: {
    src: string;
    title: string;
    url?: string | null;
    onInfo?: (info: LiveInfo) => void;
}) {
    const box = useRef<HTMLDivElement>(null);
    const frame = useRef<HTMLIFrameElement>(null);
    const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [state, setState] = useState<PlayerState>({
        playing: true,
        muted: true,
        current: 0,
        duration: 0,
        durationAt: 0,
        isLive: null,
    });
    const [replay, setReplay] = useState(false);
    const [quality, setQuality] = useState(false);
    const [controls, setControls] = useState(true);
    const [fullscreen, setFullscreen] = useState(false);

    const command = useCallback((func: string, args: unknown[] = []) => {
        frame.current?.contentWindow?.postMessage(
            JSON.stringify({ event: 'command', func, args }),
            '*',
        );
    }, []);

    // Ask the player to report its state, then follow what it sends.
    useEffect(() => {
        const listen = () =>
            frame.current?.contentWindow?.postMessage(
                JSON.stringify({
                    event: 'listening',
                    id: 'live',
                    channel: 'widget',
                }),
                '*',
            );
        const retry = setInterval(listen, 1500);

        const onMessage = (event: MessageEvent) => {
            if (
                event.source !== frame.current?.contentWindow ||
                typeof event.data !== 'string'
            ) {
                return;
            }

            let data: {
                event?: string;
                info?: {
                    playerState?: number;
                    muted?: boolean;
                    currentTime?: number;
                    duration?: number;
                    videoData?: {
                        title?: string;
                        author?: string;
                        isLive?: boolean;
                    };
                };
            };

            try {
                data = JSON.parse(event.data);
            } catch {
                return;
            }

            if (data.event !== 'infoDelivery' || !data.info) {
                return;
            }

            clearInterval(retry);
            const info = data.info;

            setState((previous) => ({
                playing:
                    info.playerState === undefined
                        ? previous.playing
                        : info.playerState === 1 || info.playerState === 3,
                muted: info.muted ?? previous.muted,
                current: info.currentTime ?? previous.current,
                duration: info.duration ?? previous.duration,
                durationAt:
                    info.duration !== undefined &&
                    info.duration !== previous.duration
                        ? Date.now()
                        : previous.durationAt,
                isLive:
                    typeof info.videoData?.isLive === 'boolean'
                        ? info.videoData.isLive
                        : info.playerState === 0
                          ? false
                          : previous.isLive,
            }));

            if (info.videoData && onInfo) {
                onInfo({
                    title: info.videoData.title || null,
                    author: info.videoData.author || null,
                });
            }
        };

        window.addEventListener('message', onMessage);

        return () => {
            clearInterval(retry);
            window.removeEventListener('message', onMessage);
        };
    }, [onInfo]);

    useEffect(() => {
        const onChange = () =>
            setFullscreen(document.fullscreenElement === box.current);
        document.addEventListener('fullscreenchange', onChange);

        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    // Controls fade away while it plays and nobody touches it.
    const wake = () => {
        setControls(true);
        clearTimeout(hideTimer.current);
        hideTimer.current = setTimeout(() => setControls(false), 3000);
    };
    useEffect(() => () => clearTimeout(hideTimer.current), []);

    const shown = controls || !state.playing || quality;
    // The live edge keeps moving even when YouTube stops sending a fresh
    // duration, so it is counted on from the last report.
    const edge =
        state.isLive !== false && state.duration > 0 && state.durationAt > 0
            ? state.duration + (Date.now() - state.durationAt) / 1000
            : state.duration;
    // Within half a minute of the edge counts as "on air".
    const atLive = edge - state.current < 30;
    // The broadcast is over: YouTube now serves its recording.
    const finished = state.isLive === false;

    // Over: stop the recording that would otherwise start from the top
    // behind the "finished" panel.
    useEffect(() => {
        if (finished && !replay) {
            command('pauseVideo');
        }
    }, [finished, replay, command]);

    const togglePlay = () => {
        command(state.playing ? 'pauseVideo' : 'playVideo');
        setState((s) => ({ ...s, playing: !s.playing }));
    };
    const toggleSound = () => {
        if (state.muted) {
            command('unMute');
            command('setVolume', [100]);
        } else {
            command('mute');
        }

        setState((s) => ({ ...s, muted: !s.muted }));
    };
    const seek = (to: number) => {
        const target = Math.max(0, Math.min(to, edge || to));
        command('seekTo', [target, true]);
        setState((s) => ({ ...s, current: target }));
    };

    // Past the edge on purpose: YouTube stops at the newest moment it has.
    const goLive = () => {
        command('seekTo', [edge + 600, true]);
        command('playVideo');
        setState((s) => ({ ...s, current: edge, playing: true }));
    };

    const button =
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none';
    const percent =
        edge > 0 ? Math.min(100, (state.current / edge) * 100) : 100;

    return (
        <div
            ref={box}
            className="group absolute inset-0 overflow-hidden bg-black"
            onPointerMove={wake}
            onPointerDown={wake}
        >
            {/* The whole picture, nothing cut off at the edges. */}
            <iframe
                ref={frame}
                src={src}
                title={title}
                className="pointer-events-none absolute inset-0 size-full"
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="strict-origin-when-cross-origin"
            />
            {/* Catches taps, so YouTube's own overlay never opens. */}
            <button
                type="button"
                aria-label={state.playing ? 'Jeda' : 'Putar'}
                className="absolute inset-0 cursor-default"
                onClick={togglePlay}
            />
            {!state.playing && (
                <span className="pointer-events-none absolute top-1/2 left-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md">
                    <Play className="ml-1 size-7 fill-white" />
                </span>
            )}

            {finished && !replay && (
                <div className="absolute inset-0 z-10 flex animate-in items-center justify-center bg-gradient-to-t from-black/90 via-black/60 to-black/40 p-6 backdrop-blur-md duration-700 fade-in">
                    <div className="flex max-w-lg animate-in flex-col items-center gap-2.5 rounded-3xl text-center text-white duration-700 zoom-in-95 fade-in sm:gap-4 sm:border sm:border-white/15 sm:bg-white/10 sm:px-10 sm:py-9 sm:shadow-2xl sm:backdrop-blur-xl">
                        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-condensed text-[10px] tracking-[0.24em] uppercase sm:px-3.5 sm:py-1.5 sm:text-[11px]">
                            <span className="size-1.5 rounded-full bg-white/70" />
                            Siaran selesai
                        </span>
                        <p className="font-display text-lg leading-[1.05] font-black tracking-[-0.03em] text-balance sm:text-4xl sm:leading-[0.95]">
                            Terima kasih sudah beribadah bersama
                        </p>
                        <p className="hidden text-sm text-white/70 sm:block">
                            Rekamannya bisa ditonton ulang kapan saja.
                        </p>
                        <div className="mt-1 flex flex-wrap justify-center gap-2">
                            <button
                                type="button"
                                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition hover:bg-white/85 sm:px-5 sm:py-2.5"
                                onClick={() => {
                                    setReplay(true);
                                    command('seekTo', [0, true]);
                                    command('playVideo');
                                    setState((s) => ({
                                        ...s,
                                        current: 0,
                                        playing: true,
                                    }));
                                }}
                            >
                                <Play className="size-4 fill-black" />
                                Tonton ulang
                            </button>
                            {url && (
                                <a
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hidden items-center gap-2 rounded-full border border-white/30 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:inline-flex"
                                >
                                    <ExternalLink className="size-4" />
                                    Buka di YouTube
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div
                className={cn(
                    'absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-3 pt-12 pb-2 transition-opacity duration-300 sm:px-4 sm:pb-3',
                    shown ? 'opacity-100' : 'pointer-events-none opacity-0',
                )}
            >
                {state.duration > 0 && (
                    <input
                        type="range"
                        aria-label="Posisi siaran"
                        min={0}
                        max={Math.max(edge, state.current)}
                        step={1}
                        value={state.current}
                        onChange={(event) => seek(Number(event.target.value))}
                        className="live-seek mb-1 block w-full"
                        style={{ ['--seek' as string]: `${percent}%` }}
                    />
                )}
                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        className={button}
                        aria-label={state.playing ? 'Jeda' : 'Putar'}
                        onClick={togglePlay}
                    >
                        {state.playing ? (
                            <Pause className="size-5 fill-white" />
                        ) : (
                            <Play className="size-5 fill-white" />
                        )}
                    </button>
                    <button
                        type="button"
                        className={button}
                        aria-label={`Mundur ${SKIP_SECONDS} detik`}
                        onClick={() => seek(state.current - SKIP_SECONDS)}
                    >
                        <RotateCcw className="size-5" />
                    </button>
                    <button
                        type="button"
                        className={button}
                        aria-label={`Maju ${SKIP_SECONDS} detik`}
                        onClick={() => seek(state.current + SKIP_SECONDS)}
                    >
                        <RotateCw className="size-5" />
                    </button>
                    <button
                        type="button"
                        className={button}
                        aria-label={
                            state.muted ? 'Nyalakan suara' : 'Matikan suara'
                        }
                        onClick={toggleSound}
                    >
                        {state.muted ? (
                            <VolumeX className="size-5" />
                        ) : (
                            <Volume2 className="size-5" />
                        )}
                    </button>
                    {finished ? (
                        <span className="ml-2 text-xs text-white/75 tabular-nums">
                            {clock(state.current)} / {clock(state.duration)}
                        </span>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={goLive}
                                className={cn(
                                    'ml-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-condensed text-[11px] tracking-[0.18em] text-white transition',
                                    atLive
                                        ? 'bg-[#e5241b]'
                                        : 'bg-white/15 hover:bg-white/25',
                                )}
                                aria-label={
                                    atLive ? 'Sedang live' : 'Kembali ke live'
                                }
                            >
                                <span className="size-1.5 rounded-full bg-white" />
                                LIVE
                            </button>
                            {!atLive && state.duration > 0 && (
                                <span className="ml-2 text-xs text-white/75 tabular-nums">
                                    −{clock(edge - state.current)}
                                </span>
                            )}
                        </>
                    )}
                    <span className="flex-1" />
                    <div className="relative">
                        <button
                            type="button"
                            className={button}
                            aria-label="Kualitas video"
                            aria-expanded={quality}
                            onClick={() => setQuality((open) => !open)}
                        >
                            <Settings className="size-5" />
                        </button>
                        {quality && (
                            <div className="absolute right-0 bottom-12 z-20 w-64 animate-in rounded-2xl border border-white/15 bg-black/55 p-2 text-left text-white shadow-2xl backdrop-blur-xl duration-200 zoom-in-95 fade-in">
                                <p className="px-3 pt-1.5 pb-1 font-condensed text-[11px] tracking-[0.2em] text-white/60 uppercase">
                                    Kualitas video
                                </p>
                                <div className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-2 text-sm font-semibold">
                                    Otomatis
                                    <Check className="size-4" />
                                </div>
                                <p className="px-3 py-2 text-xs leading-relaxed text-white/65">
                                    YouTube memilih resolusi terbaik sesuai
                                    kecepatan internet. Untuk memilih sendiri
                                    (mis. 1080p), buka di YouTube.
                                </p>
                                {url && (
                                    <a
                                        href={`${url}${url.includes('?') ? '&' : '?'}t=${Math.floor(state.current)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => {
                                            command('pauseVideo');
                                            setQuality(false);
                                        }}
                                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition hover:bg-white/10"
                                    >
                                        <ExternalLink className="size-4" />
                                        Pilih resolusi di YouTube
                                    </a>
                                )}
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        className={button}
                        aria-label={
                            fullscreen ? 'Keluar layar penuh' : 'Layar penuh'
                        }
                        onClick={() =>
                            fullscreen
                                ? void document.exitFullscreen()
                                : void box.current?.requestFullscreen?.()
                        }
                    >
                        {fullscreen ? (
                            <Minimize className="size-5" />
                        ) : (
                            <Maximize className="size-5" />
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

/**
 * Under the player: LIVE mark, the big title, and the account it streams
 * from with a link to the original. YouTube does not hand out the
 * channel's picture without an API key, so the church logo stands in.
 */
/**
 * "Theme : sub - Speaker (Church)": the part after the last " - " or " | "
 * (usually the speaker) goes on a smaller line under the title.
 */
export function splitTitle(title: string): {
    main: string;
    detail: string | null;
} {
    const match = title.match(/^(.{8,}?)\s+[-–—|]\s+([^-–—|]{3,})$/);

    return match
        ? { main: match[1].trim(), detail: match[2].trim() }
        : { main: title, detail: null };
}

export function LiveCaption({
    title,
    author,
    url,
    linkLabel = 'Tonton di YouTube',
}: {
    title: string;
    author: string | null;
    url: string | null;
    linkLabel?: string;
}) {
    const { main, detail } = splitTitle(title);
    const long = main.length > 38;

    return (
        <div className="mx-auto mt-5 flex max-w-6xl flex-col items-start gap-3 text-left">
            <div className="grid gap-1.5">
                <h2
                    title={title}
                    className={cn(
                        'line-clamp-3 font-display leading-[0.95] font-black tracking-[-0.035em] text-balance sm:line-clamp-2',
                        long
                            ? 'text-2xl sm:text-4xl lg:text-5xl'
                            : 'text-3xl sm:text-5xl lg:text-6xl',
                    )}
                >
                    {main}
                </h2>
                {detail && (
                    <p className="line-clamp-1 text-base font-semibold text-band-muted sm:text-lg">
                        {detail}
                    </p>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="inline-flex items-center gap-2.5">
                    <span className="flex size-9 items-center justify-center overflow-hidden rounded-full border border-band-line bg-band/40">
                        <AppLogoIcon className="size-6 fill-flame object-contain" />
                    </span>
                    <span className="font-semibold">
                        {author ?? 'GGP Elim'}
                    </span>
                </span>
                {url && (
                    <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm text-band-muted underline-offset-4 hover:underline"
                    >
                        <ExternalLink className="size-3.5" />
                        {linkLabel}
                    </a>
                )}
            </div>
        </div>
    );
}

const dayFormat = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Jakarta',
});
const timeFormat = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
});

/** Days, hours, minutes and seconds left, for the big countdown. */
function countdown(ms: number): { value: number; label: string }[] {
    const total = Math.max(0, Math.floor(ms / 1000));

    return [
        { value: Math.floor(total / 86400), label: 'Hari' },
        { value: Math.floor((total % 86400) / 3600), label: 'Jam' },
        { value: Math.floor((total % 3600) / 60), label: 'Menit' },
        { value: total % 60, label: 'Detik' },
    ];
}

/**
 * A scheduled broadcast in the hero frame: its cover, softly blurred, and
 * a big countdown on a fading glass panel. Once the time comes, the page
 * checks every minute so the player appears as soon as the stream is on air.
 */
export function UpcomingFrame({ upcoming }: { upcoming: HeroUpcoming }) {
    const start = new Date(upcoming.starts_at).getTime();
    const [now, setNow] = useState<number | null>(null);
    const [cover, setCover] = useState(upcoming.thumbnail);
    const started = now !== null && now >= start;
    // Shown big in the middle first, then it glides to the top-right
    // corner so the cover can be seen; a tap brings it back.
    const [docked, setDocked] = useState(false);

    useEffect(() => {
        const timer = window.setTimeout(() => setDocked(true), 2800);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        setNow(Date.now());
        const timer = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        if (!started) {
            return;
        }

        const timer = window.setInterval(() => router.reload(), 60_000);

        return () => window.clearInterval(timer);
    }, [started]);

    return (
        <div className="absolute inset-0 overflow-hidden">
            {cover && (
                <img
                    src={cover}
                    alt=""
                    className="absolute inset-0 size-full object-cover"
                    onError={() =>
                        setCover((current) =>
                            current?.includes('_live')
                                ? current.replace('_live', '')
                                : null,
                        )
                    }
                />
            )}
            {/* Light shade only: the cover stays clearly visible. */}
            <div
                className={cn(
                    'absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-black/25 transition-opacity duration-1000',
                    docked && 'opacity-40',
                )}
            />
            <button
                type="button"
                aria-label={
                    docked ? 'Perbesar hitung mundur' : 'Kecilkan hitung mundur'
                }
                onClick={() => setDocked((value) => !value)}
                className={cn(
                    'absolute flex w-max animate-in cursor-pointer flex-col items-center gap-2 rounded-[22px] border border-white/25 bg-white/10 px-3.5 py-3 text-center text-white shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl transition-all duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] zoom-in-95 fade-in motion-reduce:transition-none sm:gap-4 sm:rounded-[32px] sm:px-7 sm:py-6',
                    docked
                        ? 'top-3 left-[calc(100%-0.75rem)] origin-top-right -translate-x-full translate-y-0 scale-[0.52] sm:top-5 sm:left-[calc(100%-1.25rem)] sm:scale-[0.55]'
                        : 'top-1/2 left-1/2 origin-center -translate-x-1/2 -translate-y-1/2 scale-100',
                )}
            >
                <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 font-condensed text-[10px] tracking-[0.24em] uppercase sm:text-xs">
                    <span className="size-1.5 rounded-full bg-[#ff453a] motion-safe:animate-pulse sm:size-2" />
                    Segera live
                </span>
                {started ? (
                    <p className="px-2 font-display text-2xl leading-none font-black tracking-[-0.035em] sm:text-5xl">
                        Sebentar lagi dimulai
                    </p>
                ) : (
                    <div className="flex gap-1.5 sm:gap-3">
                        {countdown(now === null ? 0 : start - now).map(
                            (part) => (
                                <span
                                    key={part.label}
                                    className="flex w-[3.25rem] flex-col items-center rounded-2xl border border-white/25 bg-white/10 py-1.5 shadow-inner shadow-white/5 backdrop-blur-xl sm:w-28 sm:rounded-3xl sm:py-4"
                                >
                                    <span className="font-display text-xl leading-none font-black tracking-[-0.04em] tabular-nums sm:text-6xl">
                                        {now === null
                                            ? '--'
                                            : String(part.value).padStart(
                                                  2,
                                                  '0',
                                              )}
                                    </span>
                                    <span className="mt-1 font-condensed text-[9px] tracking-[0.2em] text-white/70 uppercase sm:mt-2 sm:text-[11px]">
                                        {part.label}
                                    </span>
                                </span>
                            ),
                        )}
                    </div>
                )}
                <p className="text-[11px] text-white/90 sm:text-sm">
                    {dayFormat.format(start)} · {timeFormat.format(start)} WIB
                </p>
            </button>
        </div>
    );
}
