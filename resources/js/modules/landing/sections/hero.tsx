import { Link } from '@inertiajs/react';
import {
    BookOpen,
    ChevronLeft,
    ChevronRight,
    HandHeart,
    Pause,
    Play,
    Radio,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { publicButton } from '@/layouts/public-layout';
import { cn } from '@/lib/utils';
import { index as devotionals } from '@/routes/devotionals/public';
import { prayer } from '@/routes/landing';
import { sectionIds, SmartLink } from '../components';
import { LiveCaption, LivePlayer, UpcomingFrame } from '../live-player';
import type { LiveInfo } from '../live-player';
import type {
    HeroContent,
    HeroLive,
    HeroSlide,
    HeroUpcoming,
    HeroVideo,
} from '../types';

/** Time each theme slide stays on screen. */
const SLIDE_MS = 7000;

function prefersReducedMotion(): boolean {
    return (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}

/**
 * First homepage segment: a big welcome over the church's grainy band.
 * Admin picks how the uploaded videos show: in a wide frame under the
 * welcome ("frame") or full width behind it, softly blurred
 * ("background"). A live stream always plays in the frame, in front. One
 * button pauses all motion (WCAG 2.2.2), the arrows beside it go through the
 * slides and videos by hand; visitors who ask for reduced motion start
 * paused.
 */
export function HeroSection({ content }: { content: HeroContent }) {
    const slides = content.slides ?? [];
    const videos = content.videos ?? [];
    const live = content.live?.is_live ? content.live : null;
    // A scheduled broadcast takes the frame the same way a live one does.
    const upcoming = live ? null : (content.live?.upcoming ?? null);
    const onAir = live !== null || upcoming !== null;
    const [liveInfo, setLiveInfo] = useState<LiveInfo | null>(null);
    const background = content.video_mode === 'background' && videos.length > 0;

    const [playing, setPlaying] = useState(true);
    const [slide, setSlide] = useState(0);
    const [video, setVideo] = useState(0);
    const step = useCallback(
        (by: 1 | -1) => {
            const turn = (count: number) => (current: number) =>
                count > 0 ? (current + by + count) % count : 0;
            setSlide(turn(slides.length));
            setVideo(turn(videos.length));
        },
        [slides.length, videos.length],
    );
    const nextVideo = useCallback(
        () => setVideo((current) => (current + 1) % videos.length),
        [videos.length],
    );

    useEffect(() => {
        if (prefersReducedMotion()) {
            setPlaying(false);
        }
    }, []);

    useEffect(() => {
        if (!playing || slides.length < 2) {
            return;
        }

        const timer = window.setTimeout(
            () => setSlide((current) => (current + 1) % slides.length),
            SLIDE_MS,
        );

        return () => window.clearTimeout(timer);
    }, [playing, slide, slides.length]);

    const theme = slides[slide];
    const hasMotion = videos.length > 0 || slides.length > 1;
    const hasMany = slides.length > 1 || videos.length > 1;
    const round =
        'flex size-12 shrink-0 items-center justify-center rounded-full glass-float text-band-fg transition-colors hover:bg-band-fg/10';
    const controls = hasMotion ? (
        <div className="flex shrink-0 items-center gap-2">
            {hasMany && (
                <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Sebelumnya"
                    className={round}
                >
                    <ChevronLeft className="size-5" />
                </button>
            )}
            <button
                type="button"
                onClick={() => setPlaying((value) => !value)}
                aria-label={
                    playing
                        ? 'Hentikan video dan slide'
                        : 'Putar video dan slide'
                }
                className={round}
            >
                {playing ? (
                    <Pause className="size-4" />
                ) : (
                    <Play className="size-4" />
                )}
            </button>
            {hasMany && (
                <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Berikutnya"
                    className={round}
                >
                    <ChevronRight className="size-5" />
                </button>
            )}
        </div>
    ) : null;

    const ctas = (
        <>
            {content.primary_cta && (
                <SmartLink
                    href={content.primary_cta.href}
                    className={publicButton.solid}
                >
                    {content.primary_cta.label}
                </SmartLink>
            )}
            {content.secondary_cta && (
                <SmartLink
                    href={content.secondary_cta.href}
                    className={publicButton.glass}
                >
                    {content.secondary_cta.label}
                </SmartLink>
            )}
        </>
    );

    return (
        <section
            id={sectionIds.hero}
            aria-label="Selamat datang"
            className={cn(
                'relative isolate scroll-mt-24 overflow-hidden px-4 pt-32 pb-16 text-band-fg sm:px-6 sm:pt-40 sm:pb-24 lg:px-10',
                background && 'flex min-h-[100svh] flex-col',
            )}
        >
            {background && (
                <BackgroundVideo
                    videos={videos}
                    index={video}
                    onEnd={nextVideo}
                    playing={playing}
                />
            )}

            {/* Corner ornament; the live caption takes that spot. */}
            <div
                aria-hidden="true"
                className={cn(
                    'absolute bottom-8 left-6 hidden h-28 w-52 border-r border-b border-band-line bg-[linear-gradient(var(--band-line)_1px,transparent_1px),linear-gradient(90deg,var(--band-line)_1px,transparent_1px)] bg-[size:22px_20px] lg:left-10',
                    !onAir && 'sm:block',
                )}
            />

            <div className="relative mx-auto w-full max-w-7xl text-center">
                <p className="font-condensed text-xs tracking-[0.32em] text-band-accent sm:text-sm">
                    GEREJA GERAKAN PENTAKOSTA · CIPUTAT
                </p>
                <h1 className="mt-4 font-display text-6xl leading-[0.9] font-black tracking-[-0.045em] text-balance [text-shadow:var(--band-glow)] sm:text-8xl lg:text-9xl">
                    {content.headline || 'Selamat Datang'}
                </h1>
                <p className="mt-4 font-condensed text-xl tracking-wide sm:text-3xl">
                    {content.subheadline || 'di GGP ELIM Rumah Kasih Karunia'}
                </p>

                {background && !onAir && (
                    <div className="mt-10 flex flex-wrap justify-center gap-3">
                        {ctas}
                    </div>
                )}

                {(!background || onAir) && (
                    <MediaFrame
                        live={live}
                        upcoming={upcoming}
                        onLiveInfo={setLiveInfo}
                        videos={background ? [] : videos}
                        index={video}
                        onEnd={nextVideo}
                        playing={playing}
                    >
                        {!onAir && (
                            <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
                                {theme && <ThemeCard slide={theme} />}
                                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                                    {ctas}
                                    {controls}
                                </div>
                            </div>
                        )}
                    </MediaFrame>
                )}

                {live && (
                    <LiveCaption
                        title={
                            live.title ??
                            liveInfo?.title ??
                            'Ibadah sedang berlangsung'
                        }
                        author={liveInfo?.author ?? null}
                        url={live.url}
                    />
                )}

                {upcoming && (
                    <LiveCaption
                        title={upcoming.title ?? 'Ibadah live'}
                        author={null}
                        url={upcoming.url}
                        linkLabel="Ingatkan saya di YouTube"
                    />
                )}
            </div>

            {background && !onAir && (
                <div className="relative mx-auto mt-auto flex w-full max-w-7xl flex-col gap-4 pt-16 sm:flex-row sm:items-end sm:justify-between">
                    {theme ? <ThemeCard slide={theme} /> : <span />}
                    {controls}
                </div>
            )}

            <nav
                aria-label="Pintasan"
                className="absolute top-1/2 right-6 hidden -translate-y-1/2 flex-col gap-3 xl:flex"
            >
                <Link
                    href={prayer()}
                    aria-label="Form doa"
                    className="flex size-12 items-center justify-center rounded-full glass-float text-band-fg transition-colors hover:bg-band-fg/10"
                >
                    <HandHeart className="size-5" />
                </Link>
                <Link
                    href={devotionals()}
                    aria-label="Renungan harian"
                    className="flex size-12 items-center justify-center rounded-full glass-float text-band-fg transition-colors hover:bg-band-fg/10"
                >
                    <BookOpen className="size-5" />
                </Link>
            </nav>
        </section>
    );
}

/**
 * Wide frame under the welcome. Always dark inside (it holds a video or a
 * live player), so it forces the dark tokens for what sits on top.
 */
function MediaFrame({
    live,
    upcoming = null,
    onLiveInfo,
    videos,
    index,
    onEnd,
    playing,
    children,
}: {
    live: HeroLive | null;
    upcoming?: HeroUpcoming | null;
    onLiveInfo?: (info: LiveInfo) => void;
    videos: HeroVideo[];
    index: number;
    onEnd: () => void;
    playing: boolean;
    children?: ReactNode;
}) {
    // Dark only when it shows a video or the live player; an empty frame
    // follows the light or dark theme like the rest of the band.
    const onAir = live !== null || upcoming !== null;
    const hasMedia = onAir || videos.length > 0;

    return (
        <div
            style={
                live?.aspect
                    ? {
                          aspectRatio: live.aspect,
                          // Upright streams: as tall as the screen allows.
                          maxWidth:
                              live.aspect < 1
                                  ? `calc(78svh * ${live.aspect})`
                                  : undefined,
                      }
                    : undefined
            }
            className={cn(
                'relative mx-auto mt-10 max-w-6xl overflow-hidden rounded-2xl text-left text-band-fg sm:mt-14',
                // A live stream keeps the video's own shape, nothing cut off.
                onAir
                    ? 'aspect-video'
                    : 'aspect-[4/5] sm:aspect-video lg:aspect-[16/7]',
                hasMedia
                    ? 'dark border border-white/15 bg-[#121218]'
                    : 'border border-band-line bg-band/40 bg-[radial-gradient(70%_80%_at_85%_15%,var(--ember-4),transparent_70%),radial-gradient(60%_70%_at_10%_95%,var(--ember-1),transparent_70%)]',
            )}
        >
            {live ? (
                <LiveFrame live={live} onInfo={onLiveInfo} />
            ) : upcoming ? (
                <UpcomingFrame upcoming={upcoming} />
            ) : (
                videos.length > 0 && (
                    <VideoPlaylist
                        videos={videos}
                        index={index}
                        onEnd={onEnd}
                        playing={playing}
                        className="absolute inset-0 size-full object-cover"
                    />
                )
            )}
            {!onAir && videos.length > 0 && (
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
            )}
            {children}
        </div>
    );
}

/** Full-width video behind the welcome, softly blurred and tinted. */
function BackgroundVideo({
    videos,
    index,
    onEnd,
    playing,
}: {
    videos: HeroVideo[];
    index: number;
    onEnd: () => void;
    playing: boolean;
}) {
    return (
        <div aria-hidden="true" className="absolute inset-0 -z-10">
            <VideoPlaylist
                videos={videos}
                index={index}
                onEnd={onEnd}
                playing={playing}
                className="absolute inset-0 size-full scale-110 object-cover blur-[6px]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-band/70 via-band/45 to-band/90" />
            <div className="absolute inset-0 bg-ember opacity-50 mix-blend-normal" />
        </div>
    );
}

function ThemeCard({ slide }: { slide: HeroSlide }) {
    return (
        <div
            key={slide.title}
            className="max-w-xl animate-in rounded-3xl glass-float px-5 py-4 text-left text-band-fg duration-700 fade-in sm:px-6 sm:py-5"
            aria-live="polite"
        >
            {slide.eyebrow && (
                <p className="font-condensed text-xs tracking-[0.24em] text-band-accent uppercase">
                    {slide.eyebrow}
                </p>
            )}
            <p className="mt-1.5 font-display text-xl leading-tight font-extrabold tracking-tight text-balance sm:text-3xl">
                {slide.title}
            </p>
            {slide.reference && (
                <p className="mt-1.5 text-sm text-band-muted">
                    {slide.reference}
                </p>
            )}
        </div>
    );
}

/**
 * Admin's videos, muted, one after another (the only one loops). Paused
 * together with the slides by the hero's pause button.
 */
function VideoPlaylist({
    videos,
    index,
    onEnd,
    playing,
    className,
}: {
    videos: HeroVideo[];
    index: number;
    onEnd: () => void;
    playing: boolean;
    className?: string;
}) {
    const ref = useRef<HTMLVideoElement>(null);
    const video = videos[index % videos.length];

    useEffect(() => {
        const element = ref.current;

        if (!element) {
            return;
        }

        if (playing) {
            // Browsers may refuse autoplay (data saver); the poster stays.
            element.play().catch(() => undefined);
        } else {
            element.pause();
        }
    }, [playing, index]);

    return (
        <video
            key={video.id}
            ref={ref}
            className={className}
            src={video.url}
            poster={video.poster ?? undefined}
            muted
            playsInline
            preload="metadata"
            autoPlay={playing}
            loop={videos.length === 1}
            onEnded={onEnd}
            aria-label={video.title ?? 'Video suasana ibadah GGP Elim'}
        />
    );
}

/** The live stream: our own player, else a button to the link. */
function LiveFrame({
    live,
    onInfo,
}: {
    live: HeroLive;
    onInfo?: (info: LiveInfo) => void;
}) {
    if (live.embed_url) {
        return (
            <LivePlayer
                src={live.embed_url}
                url={live.url}
                title={
                    live.title
                        ? `Siaran langsung: ${live.title}`
                        : 'Siaran langsung GGP Elim'
                }
                onInfo={onInfo}
            />
        );
    }

    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-6 text-center">
            <Radio className="size-10 text-[#ff453a] motion-safe:animate-pulse" />
            {live.url && (
                <a
                    href={live.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={publicButton.solid}
                >
                    <Play className="size-4" />
                    Tonton live
                </a>
            )}
        </div>
    );
}
