import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    Chips,
    ErrorState,
    Field,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
    SectionTitle,
    Toggle,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import {
    confirm,
    errorText,
    kelola,
    pickPicture,
    type Saved,
} from '@/lib/kelola';
import { radius, space } from '@/theme';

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
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'landing', 'video'],
        queryFn: () => kelola<Data>('/landing/video'),
    });
    const [live, setLive] = useState({ url: '', title: '', is_live: false });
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

    if (query.isPending) return <Loading />;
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
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {message ? <Notice tone="success">{message}</Notice> : null}

            <Panel tone={data.live.isOn ? 'flame' : 'plain'}>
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
                <Field
                    label="Judul (opsional)"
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
            </Panel>

            <SectionTitle>Tampilan video</SectionTitle>
            <Chips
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

            <SectionTitle>
                Video ({data.videos.length}/{data.rules.maxCount})
            </SectionTitle>
            {data.videos.length === 0 && !adding ? (
                <Body muted>Belum ada video.</Body>
            ) : null}
            {data.videos.map((video, index) => (
                <Panel
                    key={video.id}
                    style={{ opacity: video.isActive ? 1 : 0.6 }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            gap: space.md,
                            alignItems: 'center',
                        }}
                    >
                        {video.posterUrl ? (
                            <Image
                                source={video.posterUrl}
                                style={{
                                    width: 96,
                                    aspectRatio: 16 / 9,
                                    borderRadius: radius.field,
                                }}
                                contentFit="cover"
                            />
                        ) : null}
                        <View style={{ flex: 1, gap: 2 }}>
                            <Heading size={15}>
                                {video.title || `Video ${index + 1}`}
                            </Heading>
                            <Body muted size={12}>
                                {video.sizeMb} MB
                                {video.isActive ? '' : ' · disembunyikan'}
                            </Body>
                        </View>
                    </View>
                    <Actions>
                        {index > 0 ? (
                            <Button
                                size="sm"
                                variant="outline"
                                icon="arrow-up"
                                title="Naik"
                                onPress={() => reorder(index, -1)}
                            />
                        ) : null}
                        {index < data.videos.length - 1 ? (
                            <Button
                                size="sm"
                                variant="outline"
                                icon="arrow-down"
                                title="Turun"
                                onPress={() => reorder(index, 1)}
                            />
                        ) : null}
                        <Button
                            size="sm"
                            variant="outline"
                            icon={
                                video.isActive
                                    ? 'eye-off-outline'
                                    : 'eye-outline'
                            }
                            title={video.isActive ? 'Sembunyikan' : 'Tampilkan'}
                            onPress={() =>
                                void run('toggle', () =>
                                    kelola<Saved>(
                                        `/landing/video/${video.id}`,
                                        {
                                            method: 'POST',
                                            body: {
                                                _method: 'PATCH',
                                                title: video.title,
                                                is_active: !video.isActive,
                                            },
                                        },
                                    ),
                                )
                            }
                        />
                        <Button
                            size="sm"
                            variant="danger"
                            icon="trash-outline"
                            title="Hapus"
                            onPress={() =>
                                confirm(
                                    'Hapus video?',
                                    'Video ini hilang dari beranda.',
                                    'Hapus',
                                    () =>
                                        void run('delete', () =>
                                            kelola<Saved>(
                                                `/landing/video/${video.id}`,
                                                { method: 'DELETE' },
                                            ),
                                        ),
                                )
                            }
                        />
                    </Actions>
                </Panel>
            ))}

            {adding ? (
                <Panel tone="sky">
                    <Heading size={16}>Video baru</Heading>
                    <Body size={13}>
                        {adding.file.name} ·{' '}
                        {((adding.file.size ?? 0) / 1048576).toFixed(1)} MB
                    </Body>
                    <Field
                        label="Judul (opsional)"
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
                            loading={busy === 'upload'}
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
                                if (
                                    await run('upload', () =>
                                        kelola<Saved>('/landing/video', {
                                            method: 'POST',
                                            body,
                                        }),
                                    )
                                )
                                    setAdding(null);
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
