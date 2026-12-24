import {
    ExternalLink,
    Maximize,
    Minimize,
    Pause,
    Play,
    RotateCcw,
    RotateCw,
    Volume2,
    VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

/** What the YouTube player reports about the stream. */
export type LiveInfo = { title: string | null; author: string | null };

type PlayerState = {
    playing: boolean;
    muted: boolean;
    current: number;
    duration: number;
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
    onInfo,
}: {
    src: string;
    title: string;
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
    });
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
                    videoData?: { title?: string; author?: string };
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

    const shown = controls || !state.playing;
    // Within half a minute of the end counts as "on air".
    const atLive = state.duration - state.current < 30;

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
        const target = Math.max(0, Math.min(to, state.duration || to));
        command('seekTo', [target, true]);
        setState((s) => ({ ...s, current: target }));
    };

    const button =
        'inline-flex size-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none';
    const percent =
        state.duration > 0
            ? Math.min(100, (state.current / state.duration) * 100)
            : 100;

    return (
        <div
            ref={box}
            className="group absolute inset-0 overflow-hidden bg-black"
            onPointerMove={wake}
            onPointerDown={wake}
        >
            {/* Slightly enlarged so YouTube's corner marks stay out of view. */}
            <iframe
                ref={frame}
                src={src}
                title={title}
                className="pointer-events-none absolute top-1/2 left-1/2 h-[116%] w-[116%] -translate-x-1/2 -translate-y-1/2"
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
                        max={state.duration}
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
                    <button
                        type="button"
                        onClick={() => seek(state.duration)}
                        className={cn(
                            'ml-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-condensed text-[11px] tracking-[0.18em] text-white transition',
                            atLive
                                ? 'bg-[#e5241b]'
                                : 'bg-white/15 hover:bg-white/25',
                        )}
                        aria-label={atLive ? 'Sedang live' : 'Kembali ke live'}
                    >
                        <span className="size-1.5 rounded-full bg-white" />
                        LIVE
                    </button>
                    {!atLive && state.duration > 0 && (
                        <span className="ml-2 text-xs text-white/75 tabular-nums">
                            −{clock(state.duration - state.current)}
                        </span>
                    )}
                    <span className="flex-1" />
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
export function LiveCaption({
    title,
    author,
    url,
}: {
    title: string;
    author: string | null;
    url: string | null;
}) {
    return (
        <div className="mx-auto mt-5 flex max-w-6xl flex-col items-start gap-3 text-left">
            <h2 className="font-display text-3xl leading-[0.95] font-black tracking-[-0.035em] text-balance sm:text-5xl lg:text-6xl">
                {title}
            </h2>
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
                        Tonton di YouTube
                    </a>
                )}
            </div>
        </div>
    );
}
