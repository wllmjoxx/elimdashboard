import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    HeaderButton,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { DateField } from '@/components/date-picker';
import {
    GallerySourcePanel,
    type GallerySource,
} from '@/components/gallery-source';
import { ApiError } from '@/lib/api';
import { kelola, type Saved } from '@/lib/kelola';
import { radius, space, usePalette } from '@/theme';

type Album = {
    id: number;
    title: string;
    eventDateLabel: string | null;
    coverUrl: string | null;
    photoCount: number;
    activePhotoCount: number;
    isActive: boolean;
};

/** Kelola › Galeri: albums, newest first. */
export default function GalleryAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [adding, setAdding] = useState(false);
    const [values, setValues] = useState({
        title: '',
        event_date: '',
        description: '',
    });
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);
    const list = useQuery({
        queryKey: ['kelola', 'galeri'],
        queryFn: () =>
            kelola<{
                albums: Album[];
                canManage: boolean;
                source: GallerySource;
            }>('/galeri'),
    });

    const create = async () => {
        setBusy(true);
        setError(null);
        try {
            await kelola<Saved>('/galeri', {
                method: 'POST',
                body: {
                    ...values,
                    event_date: values.event_date || null,
                    is_active: true,
                },
            });
            setAdding(false);
            setValues({ title: '', event_date: '', description: '' });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'galeri'],
            });
        } catch (e) {
            setError(
                e instanceof ApiError
                    ? e
                    : new ApiError('Terjadi kesalahan.', 0),
            );
        } finally {
            setBusy(false);
        }
    };

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen
                options={{
                    title: 'Galeri',
                    headerRight: list.data?.canManage
                        ? () => (
                              <HeaderButton
                                  icon="add"
                                  label="Album baru"
                                  onPress={() => setAdding(true)}
                              />
                          )
                        : undefined,
                }}
            />
            {adding ? (
                <Panel>
                    <Heading size={18}>Album baru</Heading>
                    <Field
                        label="Judul album"
                        value={values.title}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, title: t }))
                        }
                        error={error?.field('title')}
                    />
                    <DateField
                        label="Tanggal kegiatan"
                        optional
                        value={values.event_date}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, event_date: t }))
                        }
                        error={error?.field('event_date')}
                    />
                    <Field
                        label="Keterangan"
                        placeholder="Opsional"
                        value={values.description}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, description: t }))
                        }
                        error={error?.field('description')}
                    />
                    <Button
                        title="Buat album"
                        loading={busy}
                        onPress={() => void create()}
                    />
                    <Button
                        title="Batal"
                        variant="outline"
                        onPress={() => setAdding(false)}
                    />
                </Panel>
            ) : null}
            {list.data?.canManage ? (
                <GallerySourcePanel
                    key={list.data.source.mode}
                    source={list.data.source}
                />
            ) : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.albums.length === 0 ? (
                <Empty icon="images-outline">Belum ada album</Empty>
            ) : null}
            <View
                style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: space.md,
                }}
            >
                {list.data?.albums.map((album) => (
                    <View key={album.id} style={{ width: '47.5%' }}>
                        <Panel
                            style={{ padding: 0, gap: 0 }}
                            onPress={() =>
                                router.push(`/kelola/galeri/${album.id}`)
                            }
                        >
                            {album.coverUrl ? (
                                <Image
                                    source={album.coverUrl}
                                    style={{ width: '100%', aspectRatio: 1 }}
                                    contentFit="cover"
                                />
                            ) : (
                                <View
                                    style={{
                                        width: '100%',
                                        aspectRatio: 1,
                                        backgroundColor: c.fill,
                                        borderTopLeftRadius: radius.card,
                                        borderTopRightRadius: radius.card,
                                    }}
                                />
                            )}
                            <View style={{ padding: space.md, gap: 4 }}>
                                <Heading size={15}>{album.title}</Heading>
                                <Body muted size={12}>
                                    {album.activePhotoCount} foto
                                    {album.eventDateLabel
                                        ? ` · ${album.eventDateLabel}`
                                        : ''}
                                </Body>
                                {!album.isActive ? (
                                    <Pill tone="muted">Disembunyikan</Pill>
                                ) : null}
                            </View>
                        </Panel>
                    </View>
                ))}
            </View>
            {list.data && !list.data.canManage ? (
                <Notice>Anda bisa mengunggah foto ke album yang ada.</Notice>
            ) : null}
        </Screen>
    );
}
