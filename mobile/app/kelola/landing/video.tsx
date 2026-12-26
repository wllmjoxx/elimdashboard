import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Pill,
    RowIcon,
    Screen,
    Segmented,
    Toggle,
    TrashButton,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import {
    confirm,
    errorText,
    kelola,
    pickPicture,
    type Saved,
} from '@/lib/kelola';
import { startUpload } from '@/lib/uploads';
import { youtubePreview } from '@/lib/youtube';
import { radius, space, usePalette } from '@/theme';

type Video = {
    id: number;
    title: string | null;
    url: string;
    posterUrl: string | null;
    sizeMb: number;
    isActive: boolean;
};

type Data = {
    videos: Video[];
    live: {
        url: string;
        title: string;
        isLive: boolean;
        isOn: boolean;
        embeddable: boolean;
        startedAt: string | null;
        autoOffHours: number;
    };
    videoMode: 'frame' | 'background';
    rules: { maxMb: number; maxCount: number; recommended: string };
};

/** Kelola › Landing › Video & live: homepage videos and the live stream. */
export default function MediaAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'landing', 'video'],
        queryFn: () => kelola<Data>('/landing/video'),
    });
    const [live, setLive] = useState({ url: '', title: '', is_live: false });
    // Preview follows the typed link after a short pause.
    const [previewUrl, setPreviewUrl] = useState('');
    useEffect(() => {
        const timer = setTimeout(() => setPreviewUrl(live.url), 600);

        return () => clearTimeout(timer);
    }, [live.url]);
    const preview = youtubePreview(previewUrl);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    const [adding, setAdding] = useState<{
        file: DocumentPicker.DocumentPickerAsset;
        title: string;
        poster: { part: Blob; uri: string } | null;
    } | null>(null);

    useEffect(() => {
        const d = query.data?.live;
        if (d) setLive({ url: d.url, title: d.title, is_live: d.isLive });
    }, [query.data?.live]);

    const run = async (what: string, fn: () => Promise<Saved>) => {
        setBusy(what);
        setFailure(null);
        setError(null);
        try {
            const saved = await fn();
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'landing', 'video'],
            });
            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
            return false;
        } finally {
            setBusy(null);
        }
    };

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (query.isError)
        return (
            <ErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
            />
        );
    const data = query.data;

    const reorder = (index: number, step: -1 | 1) => {
        const ids = data.videos.map((v) => v.id);
        ids.splice(index + step, 0, ...ids.splice(index, 1));
        void run('order', () =>
            kelola<Saved>('/landing/video/urutan', {
                method: 'POST',
                body: { ids },
            }),
        );
    };

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: 'Video & live' }} />
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {message ? <Notice tone="success">{message}</Notice> : null}

            <Panel>
                <View
                    style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                    }}
                >
                    <Heading size={18}>Live streaming</Heading>
                    {data.live.isOn ? (
                        <Pill tone="danger">Sedang live</Pill>
                    ) : null}
                </View>
                <Field
                    label="Link YouTube / Facebook"
                    value={live.url}
                    onChangeText={(url) => setLive((v) => ({ ...v, url }))}
                    autoCapitalize="none"
                    keyboardType="url"
                    placeholder="https://youtube.com/live/…"
                    error={error?.field('url')}
                />
                {preview ? (
                    <View style={{ gap: space.xs }}>
                        <Body muted size={12}>
                            Pratinjau, belum tampil di beranda sebelum disimpan
                        </Body>
                        <View
                            style={{
                                aspectRatio: 16 / 9,
                                borderRadius: radius.field,
                                overflow: 'hidden',
                                backgroundColor: '#000',
                            }}
                        >
                            <WebView
                                source={{ uri: preview }}
                                allowsInlineMediaPlayback
                                allowsFullscreenVideo
                            />
                        </View>
                    </View>
                ) : previewUrl.trim() !== '' ? (
                    <Body muted size={12}>
                        Tautan ini tidak bisa disematkan, jadi tampil sebagai
                        tombol “Tonton live”.
                    </Body>
                ) : null}
                <Field
                    label="Judul"
                    placeholder="Opsional"
                    value={live.title}
                    onChangeText={(title) => setLive((v) => ({ ...v, title }))}
                    error={error?.field('title')}
                />
                <Toggle
                    label="Tampilkan live di beranda"
                    hint={`Mati sendiri setelah ${data.live.autoOffHours} jam.`}
                    value={live.is_live}
                    onChange={(is_live) => setLive((v) => ({ ...v, is_live }))}
                />
                {data.live.startedAt && data.live.isOn ? (
                    <Body muted size={12}>
                        Mulai {data.live.startedAt}
                    </Body>
                ) : null}
                <Button
                    title="Simpan live"
                    loading={busy === 'live'}
                    onPress={() =>
                        void run('live', () =>
                            kelola<Saved>('/landing/live', {
                                method: 'PUT',
                                body: live,
                            }),
                        )
                    }
                />
                {data.live.isOn || data.live.url !== '' ? (
                    <Button
                        title={
                            data.live.isOn ? 'Hapus dari beranda' : 'Hapus live'
                        }
                        variant="danger"
                        loading={busy === 'live-remove'}
                        onPress={() =>
                            confirm(
                                'Hapus live?',
                                'Tautan dan judulnya ikut dihapus dari beranda.',
                                'Hapus',
                                () =>
                                    void run('live-remove', () =>
                                        kelola<Saved>('/landing/live', {
                                            method: 'PUT',
                                            body: {
                                                url: '',
                                                title: '',
                                                is_live: false,
                                            },
                                        }),
                                    ).then(
                                        (ok) =>
                                            ok &&
                                            setLive({
                                                url: '',
                                                title: '',
                                                is_live: false,
                                            }),
                                    ),
                            )
                        }
                    />
                ) : null}
            </Panel>

            <View style={{ gap: space.sm }}>
                <Label>Tampilan video</Label>
                <Segmented
                    options={[
                        { value: 'frame', label: 'Dalam bingkai' },
                        { value: 'background', label: 'Jadi latar' },
                    ]}
                    value={data.videoMode}
                    onChange={(video_mode) =>
                        void run('mode', () =>
                            kelola<Saved>('/landing/mode-video', {
                                method: 'PUT',
                                body: { video_mode },
                            }),
                        )
                    }
                />
            </View>
            {data.videos.length === 0 && !adding ? (
                <Empty icon="videocam-outline">Belum ada video</Empty>
            ) : null}
            {data.videos.length > 0 ? (
                <MenuList
                    title={`Video · ${data.videos.length}/${data.rules.maxCount}`}
                    inset={space.lg}
                >
                    {data.videos.map((video, index) => (
                        <MenuItem
                            key={video.id}
                            thumb={video.posterUrl}
                            icon="videocam"
                            tone="sky"
                            title={video.title || `Video ${index + 1}`}
                            detail={`${video.sizeMb} MB${video.isActive ? '' : ' · disembunyikan'}`}
                            accessory={
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        gap: space.md,
                                        alignItems: 'center',
                                    }}
                                >
                                    <RowIcon
                                        icon="arrow-up"
                                        label="Naikkan"
                                        disabled={index === 0}
                                        onPress={() => reorder(index, -1)}
                                    />
                                    <RowIcon
                                        icon="arrow-down"
                                        label="Turunkan"
                                        disabled={
                                            index === data.videos.length - 1
                                        }
                                        onPress={() => reorder(index, 1)}
                                    />
                                    <RowIcon
                                        icon={
                                            video.isActive
                                                ? 'eye-outline'
                                                : 'eye-off-outline'
                                        }
                                        label={
                                            video.isActive
                                                ? 'Sembunyikan'
                                                : 'Tampilkan'
                                        }
                                        onPress={() =>
                                            void run('toggle', () =>
                                                kelola<Saved>(
                                                    `/landing/video/${video.id}`,
                                                    {
                                                        method: 'POST',
                                                        body: {
                                                            _method: 'PATCH',
                                                            title: video.title,
                                                            is_active:
                                                                !video.isActive,
                                                        },
                                                    },
                                                ),
                                            )
                                        }
                                    />
                                    <TrashButton
                                        label="Hapus video"
                                        onPress={() =>
                                            confirm(
                                                'Hapus video?',
                                                'Video ini hilang dari beranda.',
                                                'Hapus',
                                                () =>
                                                    void run('delete', () =>
                                                        kelola<Saved>(
                                                            `/landing/video/${video.id}`,
                                                            {
                                                                method: 'DELETE',
                                                            },
                                                        ),
                                                    ),
                                            )
                                        }
                                    />
                                </View>
                            }
                        />
                    ))}
                </MenuList>
            ) : null}
            {adding ? (
                <Panel>
                    <Heading size={16}>Video baru</Heading>
                    <Body size={13}>
                        {adding.file.name} ·{' '}
                        {((adding.file.size ?? 0) / 1048576).toFixed(1)} MB
                    </Body>
                    <Field
                        label="Judul"
                        placeholder="Opsional"
                        value={adding.title}
                        onChangeText={(title) =>
                            setAdding((a) => a && { ...a, title })
                        }
                        error={error?.field('title')}
                    />
                    {adding.poster ? (
                        <Image
                            source={adding.poster.uri}
                            style={{
                                width: '100%',
                                aspectRatio: 16 / 9,
                                borderRadius: radius.field,
                            }}
                            contentFit="cover"
                        />
                    ) : null}
                    <Button
                        size="sm"
                        variant="outline"
                        icon="image-outline"
                        title={
                            adding.poster
                                ? 'Ganti sampul'
                                : 'Pilih sampul (opsional)'
                        }
                        onPress={async () => {
                            const poster = await pickPicture(1920, {
                                aspect: [16, 9],
                            });
                            if (poster) setAdding((a) => a && { ...a, poster });
                        }}
                    />
                    {error?.field('video') ? (
                        <Notice tone="error">{error.field('video')}</Notice>
                    ) : null}
                    {error?.field('poster') ? (
                        <Notice tone="error">{error.field('poster')}</Notice>
                    ) : null}
                    <Actions>
                        <Button
                            title="Unggah"
                            onPress={async () => {
                                const body = new FormData();
                                body.append('video', {
                                    uri: adding.file.uri,
                                    name: adding.file.name,
                                    type: adding.file.mimeType ?? 'video/mp4',
                                } as unknown as Blob);
                                if (adding.title)
                                    body.append('title', adding.title);
                                if (adding.poster)
                                    body.append('poster', adding.poster.part);
                                // Runs in the background (tray above the
                                // tabs): the admin may leave this screen.
                                const size = adding.file.size ?? 0;
                                setAdding(null);
                                startUpload({
                                    path: '/kelola/landing/video',
                                    body,
                                    label: 'Video beranda',
                                    fileName: adding.file.name,
                                    size,
                                    returnTo: '/kelola/landing/video',
                                })
                                    .then(() =>
                                        queryClient.invalidateQueries({
                                            queryKey: [
                                                'kelola',
                                                'landing',
                                                'video',
                                            ],
                                        }),
                                    )
                                    .catch(() => {
                                        // Shown in the upload tray.
                                    });
                            }}
                        />
                        <Button
                            title="Batal"
                            variant="outline"
                            onPress={() => setAdding(null)}
                        />
                    </Actions>
                </Panel>
            ) : data.videos.length < data.rules.maxCount ? (
                <Button
                    icon="add"
                    variant="outline"
                    title="Tambah video"
                    onPress={async () => {
                        const result = await DocumentPicker.getDocumentAsync({
                            type: ['video/mp4', 'video/webm'],
                            copyToCacheDirectory: true,
                        });
                        const file = result.canceled ? null : result.assets[0];
                        if (file) setAdding({ file, title: '', poster: null });
                    }}
                />
            ) : null}
            <Body muted size={12}>
                {data.rules.recommended}. Maks. {data.rules.maxMb} MB.
            </Body>
        </Screen>
    );
}
