import { Head, router, useForm } from '@inertiajs/react';
import { FileInput } from '@/components/file-input';
import { startUpload } from '@/lib/uploads';
import {
    ArrowDown,
    ArrowUp,
    Eye,
    EyeOff,
    Film,
    Info,
    Radio,
    Trash2,
    Upload,
    Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LandingAdminNav } from '@/modules/landing/admin-nav';
import {
    destroy as liveDestroy,
    update as liveUpdate,
} from '@/routes/landing/live';
import { mode as modeUpdate } from '@/routes/landing/media';
import {
    destroy,
    order,
    store,
    update as videoUpdate,
} from '@/routes/landing/videos';

type Video = {
    id: number;
    title: string | null;
    url: string;
    posterUrl: string | null;
    sizeMb: number;
    isActive: boolean;
};

type Live = {
    url: string;
    title: string;
    isLive: boolean;
    mode: 'manual' | 'auto';
    channel: string;
    upcomingAt: string | null;
    checkedAt: string | null;
    isOn: boolean;
    embeddable: boolean;
    startedAt: string | null;
    autoOffHours: number;
};

type Props = {
    videos: Video[];
    live: Live;
    rules: { maxMb: number; maxCount: number; recommended: string };
    flash: string | null;
    videoMode: 'frame' | 'background';
};

/** Admin › Landing Page › Video & Live (first homepage segment). */
export default function LandingMedia({
    videos,
    live,
    rules,
    flash,
    videoMode,
}: Props) {
    return (
        <>
            <Head title="Video & Live" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <LandingAdminNav />
                <PageHeader
                    back={{ href: '/admin/landing', label: 'Landing Page' }}
                    icon={Video}
                    title="Video & Live"
                    description="Isi segmen pertama beranda. Saat live, siaran langsung menggantikan video."
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                <ModeCard mode={videoMode} />
                <LiveCard live={live} />
                <VideosCard videos={videos} rules={rules} />
            </div>
        </>
    );
}

/**
 * Same rules as LiveStream::embedUrl on the server, for the preview only:
 * the YouTube video id or channel of a link, else null.
 */
function youtubePreview(url: string): string | null {
    let parsed: URL;

    try {
        parsed = new URL(url.trim());
    } catch {
        return null;
    }

    const host = parsed.hostname.replace(/^(www\.|m\.)/, '');
    const player = 'playsinline=1&rel=0&mute=1';
    let id: string | null = null;

    if (host === 'youtu.be') {
        id = parsed.pathname.replace(/\//g, '');
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const channel = parsed.pathname.match(
            /^\/channel\/(UC[A-Za-z0-9_-]{22})/,
        );

        if (channel) {
            return `https://www.youtube.com/embed/live_stream?channel=${channel[1]}&${player}`;
        }

        id =
            parsed.searchParams.get('v') ??
            parsed.pathname.match(/^\/(?:live|embed|shorts)\/([^/?]+)/)?.[1] ??
            null;
    }

    return id && /^[A-Za-z0-9_-]{11}$/.test(id)
        ? `https://www.youtube-nocookie.com/embed/${id}?${player}`
        : null;
}

function LiveCard({ live }: { live: Live }) {
    const [mode, setMode] = useState<Live['mode']>(live.mode);
    const auto = useForm({ mode: 'auto' as const, channel: live.channel });
    const saveAuto = (event: FormEvent) => {
        event.preventDefault();
        auto.put(liveUpdate.url(), { preserveScroll: true });
    };
    const form = useForm({
        url: live.url,
        title: live.title,
        is_live: live.isLive,
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.transform((data) => ({ ...data, mode: 'manual' }));
        form.put(liveUpdate.url(), { preserveScroll: true });
    };

    // Preview follows the typed link, after a short pause.
    const [previewUrl, setPreviewUrl] = useState(form.data.url);
    useEffect(() => {
        const timer = setTimeout(() => setPreviewUrl(form.data.url), 600);

        return () => clearTimeout(timer);
    }, [form.data.url]);
    const preview = youtubePreview(previewUrl);

    const removeChannel = () =>
        window.confirm(
            live.mode === 'auto'
                ? 'Hapus channel YouTube? Deteksi otomatis berhenti dan live dari channel ini hilang dari beranda.'
                : 'Hapus channel YouTube yang tersimpan?',
        ) &&
        router.delete(liveDestroy.url(), {
            preserveScroll: true,
            onSuccess: () => {
                auto.setData('channel', '');

                if (live.mode === 'auto') {
                    form.setData({ url: '', title: '', is_live: false });
                }
            },
        });

    const remove = () =>
        window.confirm(
            'Hapus live dari beranda? Tautan dan judulnya ikut dihapus.',
        ) &&
        router.put(
            liveUpdate.url(),
            // Manual, or the channel check would bring the live back.
            { mode: 'manual', url: '', title: '', is_live: false },
            {
                preserveScroll: true,
                onSuccess: () =>
                    form.setData({ url: '', title: '', is_live: false }),
            },
        );

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="flex items-center gap-2">
                        <Radio className="size-5" />
                        Live streaming
                    </CardTitle>
                    {live.isOn ? (
                        <Badge variant="destructive">Sedang tampil</Badge>
                    ) : live.upcomingAt ? (
                        <Badge variant="secondary">Segera live</Badge>
                    ) : (
                        <Badge variant="outline">Tidak live</Badge>
                    )}
                </div>
                <SegmentedTabs
                    className="mt-2 w-fit"
                    tabs={[
                        { key: 'auto', title: 'Otomatis' },
                        { key: 'manual', title: 'Manual' },
                    ]}
                    value={mode}
                    onChange={setMode}
                />
                <CardDescription>
                    {mode === 'auto'
                        ? 'Cukup isi channel YouTube. Situs mengecek tiap 2 menit: siaran terjadwal tampil sebagai "Segera live", lalu langsung diputar saat channel live dan turun sendiri setelah selesai.'
                        : `Tempel tautan YouTube, boleh tautan pre-live (siaran terjadwal) dari jauh hari: beranda menampilkan "Segera live" lalu otomatis tayang saat mulai. Tautan lain tampil sebagai tombol "Tonton live". Live mati sendiri setelah ${live.autoOffHours} jam bila lupa dimatikan.`}
                </CardDescription>
            </CardHeader>
            <CardContent>
                {mode === 'auto' ? (
                    <form onSubmit={saveAuto} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="live-channel">
                                Channel YouTube
                            </Label>
                            <Input
                                id="live-channel"
                                inputMode="url"
                                placeholder="https://www.youtube.com/@ggpelim"
                                value={auto.data.channel}
                                onChange={(e) =>
                                    auto.setData('channel', e.target.value)
                                }
                            />
                            <InputError message={auto.errors.channel} />
                        </div>
                        {live.mode === 'auto' &&
                            (live.isOn || live.upcomingAt) && (
                                <p className="text-sm text-muted-foreground">
                                    {live.isOn
                                        ? `Tampil sejak ${live.startedAt ?? '-'}.`
                                        : `Segera live: ${live.upcomingAt}.`}
                                </p>
                            )}
                        {live.mode === 'auto' && live.checkedAt && (
                            <p className="text-xs text-muted-foreground">
                                Terakhir dicek {live.checkedAt}.
                            </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" disabled={auto.processing}>
                                {auto.processing
                                    ? 'Mengecek…'
                                    : live.mode === 'auto'
                                      ? 'Simpan & cek sekarang'
                                      : 'Pakai mode otomatis'}
                            </Button>
                            {live.channel !== '' && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="text-destructive"
                                    onClick={removeChannel}
                                >
                                    <Trash2 />
                                    Hapus channel
                                </Button>
                            )}
                        </div>
                    </form>
                ) : (
                    <form onSubmit={submit} className="grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="live-url">
                                Tautan live streaming
                            </Label>
                            <Input
                                id="live-url"
                                type="url"
                                inputMode="url"
                                placeholder="https://www.youtube.com/watch?v=…"
                                value={form.data.url}
                                onChange={(e) =>
                                    form.setData('url', e.target.value)
                                }
                            />
                            <InputError message={form.errors.url} />
                            {previewUrl.trim() !== '' &&
                                (preview ? (
                                    <div className="mt-1 grid gap-1.5">
                                        <span className="text-xs font-medium text-muted-foreground">
                                            Pratinjau, belum tampil di beranda
                                            sebelum disimpan
                                        </span>
                                        <div className="aspect-video w-full max-w-xl overflow-hidden rounded-xl bg-black">
                                            <iframe
                                                key={preview}
                                                src={preview}
                                                title="Pratinjau live streaming"
                                                className="size-full"
                                                allow="encrypted-media; picture-in-picture"
                                                referrerPolicy="strict-origin-when-cross-origin"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        Tautan ini tidak bisa disematkan, jadi
                                        tampil sebagai tombol &ldquo;Tonton
                                        live&rdquo; yang membuka tab baru.
                                    </p>
                                ))}
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="live-title">
                                Judul{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="live-title"
                                placeholder="Ibadah Raya I"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                            />
                            <InputError message={form.errors.title} />
                        </div>
                        <div className="flex items-center gap-3">
                            <Switch
                                id="live-on"
                                checked={form.data.is_live}
                                onCheckedChange={(checked) =>
                                    form.setData('is_live', checked === true)
                                }
                            />
                            <Label htmlFor="live-on">
                                Sedang live, tampilkan di beranda
                            </Label>
                        </div>
                        {live.mode === 'manual' &&
                            (live.isOn || live.upcomingAt) && (
                                <p className="text-sm text-muted-foreground">
                                    {live.isOn
                                        ? `Tampil sejak ${live.startedAt ?? '-'}.`
                                        : `Segera live: ${live.upcomingAt}.`}
                                </p>
                            )}
                        <div className="flex flex-wrap gap-2">
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan…' : 'Simpan'}
                            </Button>
                            {(live.isOn || live.url !== '') && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="text-destructive"
                                    onClick={remove}
                                >
                                    <Trash2 />
                                    {live.isOn ? 'Hapus dari beranda' : 'Hapus'}
                                </Button>
                            )}
                        </div>
                    </form>
                )}
            </CardContent>
        </Card>
    );
}

function VideosCard({
    videos,
    rules,
}: {
    videos: Video[];
    rules: Props['rules'];
}) {
    const fileInput = useRef<HTMLInputElement>(null);
    const [sizeError, setSizeError] = useState<string>();
    const form = useForm<{
        video: File | null;
        poster: File | null;
        title: string;
    }>({ video: null, poster: null, title: '' });
    const full = videos.length >= rules.maxCount;

    const pickVideo = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0] ?? null;

        // Catch oversized files before a long upload that would fail anyway.
        if (file && file.size > rules.maxMb * 1024 * 1024) {
            setSizeError(`Ukuran video maksimal ${rules.maxMb} MB.`);
            form.setData('video', null);
            event.target.value = '';

            return;
        }

        setSizeError(undefined);
        form.setData('video', file);
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (!form.data.video) {
            return;
        }

        // Runs in the background (tray in the corner), so the admin can
        // move to other pages while it uploads.
        const data = new FormData();
        data.append('video', form.data.video);

        if (form.data.poster) {
            data.append('poster', form.data.poster);
        }

        data.append('title', form.data.title);
        startUpload({
            url: store.url(),
            data,
            label: 'Video beranda',
            fileName: form.data.video.name,
        });
        form.reset();

        if (fileInput.current) {
            fileInput.current.value = '';
        }
    };

    const move = (index: number, step: number) => {
        const ids = videos.map((video) => video.id);
        const target = index + step;
        [ids[index], ids[target]] = [ids[target], ids[index]];
        router.post(order.url(), { ids }, { preserveScroll: true });
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Film className="size-5" />
                    Video beranda
                </CardTitle>
                <CardDescription>
                    Diputar tanpa suara, bergantian sesuai urutan. Bila belum
                    ada video, segmen menampilkan tema dari slide hero.
                </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6">
                <p className="flex items-start gap-2 rounded-xl bg-muted px-4 py-3 text-sm">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    <span>
                        Saran: {rules.recommended}. Maksimal {rules.maxMb} MB
                        per video, {rules.maxCount} video.
                    </span>
                </p>

                <form
                    onSubmit={submit}
                    className="grid gap-4 rounded-xl border p-4"
                >
                    <div className="grid gap-2">
                        <Label htmlFor="video-file">File video</Label>
                        <FileInput
                            ref={fileInput}
                            id="video-file"
                            accept="video/mp4,video/webm"
                            disabled={full}
                            onChange={pickVideo}
                        />
                        <InputError message={sizeError ?? form.errors.video} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="video-title">
                                Judul{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <Input
                                id="video-title"
                                placeholder="Suasana Ibadah Raya"
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                            />
                            <InputError message={form.errors.title} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="video-poster">
                                Gambar sampul{' '}
                                <span className="font-normal text-muted-foreground">
                                    (opsional)
                                </span>
                            </Label>
                            <FileInput
                                id="video-poster"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={(e) =>
                                    form.setData(
                                        'poster',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                            />
                            <InputError message={form.errors.poster} />
                        </div>
                    </div>
                    <div>
                        <Button
                            type="submit"
                            disabled={full || !form.data.video}
                        >
                            <Upload />
                            Unggah video
                        </Button>
                        <p className="mt-2 text-xs text-muted-foreground">
                            Progres tampil di pojok kanan bawah. Anda boleh
                            pindah halaman selama mengunggah.
                        </p>
                        {full && (
                            <p className="mt-2 text-sm text-muted-foreground">
                                Sudah {rules.maxCount} video. Hapus salah satu
                                untuk menambah.
                            </p>
                        )}
                    </div>
                </form>

                {videos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        Belum ada video.
                    </p>
                ) : (
                    <ul className="grid gap-3">
                        {videos.map((video, index) => (
                            <li
                                key={video.id}
                                className="flex flex-col gap-4 rounded-xl border p-3 sm:flex-row sm:items-center"
                            >
                                <video
                                    src={video.url}
                                    poster={video.posterUrl ?? undefined}
                                    preload="metadata"
                                    muted
                                    playsInline
                                    controls
                                    className="aspect-video w-full rounded-lg bg-black object-cover sm:w-56"
                                />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {video.title || `Video ${index + 1}`}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {video.sizeMb} MB ·{' '}
                                        {video.isActive
                                            ? 'Tampil'
                                            : 'Disembunyikan'}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1">
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        disabled={index === 0}
                                        onClick={() => move(index, -1)}
                                        aria-label="Naikkan urutan"
                                    >
                                        <ArrowUp />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        disabled={index === videos.length - 1}
                                        onClick={() => move(index, 1)}
                                        aria-label="Turunkan urutan"
                                    >
                                        <ArrowDown />
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        onClick={() =>
                                            router.patch(
                                                videoUpdate.url(video.id),
                                                {
                                                    title: video.title,
                                                    is_active: !video.isActive,
                                                },
                                                { preserveScroll: true },
                                            )
                                        }
                                        aria-label={
                                            video.isActive
                                                ? 'Sembunyikan video'
                                                : 'Tampilkan video'
                                        }
                                    >
                                        {video.isActive ? <Eye /> : <EyeOff />}
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    'Hapus video ini? File-nya ikut terhapus.',
                                                )
                                            ) {
                                                router.delete(
                                                    destroy.url(video.id),
                                                    { preserveScroll: true },
                                                );
                                            }
                                        }}
                                        aria-label="Hapus video"
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </CardContent>
        </Card>
    );
}

const modes = [
    {
        value: 'frame',
        label: 'Bingkai',
        description:
            'Video diputar dalam bingkai lebar di bawah tulisan sambutan.',
    },
    {
        value: 'background',
        label: 'Latar',
        description:
            'Video memenuhi bagian atas beranda di belakang sambutan, dengan blur tipis.',
    },
] as const;

/** Frame or background: how the homepage videos are shown. */
function ModeCard({ mode }: { mode: Props['videoMode'] }) {
    const form = useForm({ video_mode: mode });

    const submit = (event: FormEvent) => {
        event.preventDefault();
        form.put(modeUpdate.url(), { preserveScroll: true });
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Tampilan video</CardTitle>
                <CardDescription>
                    Saat live, siaran selalu tampil di bingkai agar tidak
                    terhalang tulisan.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={submit} className="grid gap-4">
                    <fieldset className="grid gap-3 sm:grid-cols-2">
                        <legend className="sr-only">Tampilan video</legend>
                        {modes.map((option) => (
                            <label
                                key={option.value}
                                className="flex cursor-pointer gap-3 rounded-xl border p-4 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
                            >
                                <input
                                    type="radio"
                                    name="video_mode"
                                    value={option.value}
                                    checked={
                                        form.data.video_mode === option.value
                                    }
                                    onChange={() =>
                                        form.setData('video_mode', option.value)
                                    }
                                    className="mt-1 accent-[var(--primary)]"
                                />
                                <span>
                                    <span className="block font-medium">
                                        {option.label}
                                    </span>
                                    <span className="block text-sm text-muted-foreground">
                                        {option.description}
                                    </span>
                                </span>
                            </label>
                        ))}
                    </fieldset>
                    <InputError message={form.errors.video_mode} />
                    <div>
                        <Button
                            type="submit"
                            disabled={form.processing || !form.isDirty}
                        >
                            {form.processing ? 'Menyimpan…' : 'Simpan'}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}

LandingMedia.layout = {
    breadcrumbs: [{ title: 'Landing Page', href: '/admin/landing' }],
};
