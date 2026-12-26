import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useState } from 'react';

import { View } from 'react-native';
import {
    Body,
    Button,
    Chips,
    ErrorState,
    Field,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Screen,
    SectionTitle,
    Segmented,
    Select,
    Toggle,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { errorText, kelola, pickPicture, type Saved } from '@/lib/kelola';
import { radius, space, usePalette } from '@/theme';

type Segment = {
    key: string;
    label: string;
    eyebrow: string;
    title: string;
    text: string;
    button_label: string;
    button_href: string;
    align: 'left' | 'center' | 'right';
    is_active: boolean;
    image_url: string | null;
};

type Data = {
    segments: Segment[];
    gallery: {
        albums: { id: number; title: string }[];
        albumId: number | null;
        layout: 'grid' | 'carousel' | 'masonry';
    };
    imageRules: {
        maxMb: number;
        minWidth: number;
        minHeight: number;
        recommended: string;
    };
};

/** Kelola › Landing › Segmen: the three picture bands and the home gallery. */
export default function SegmentsAdmin() {
    const c = usePalette();
    const query = useQuery({
        queryKey: ['kelola', 'landing', 'segmen'],
        queryFn: () => kelola<Data>('/landing/segmen'),
    });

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

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: 'Segmen & galeri' }} />
            {query.data.segments.map((segment) => (
                <SegmentForm
                    key={segment.key}
                    segment={segment}
                    rules={query.data.imageRules}
                />
            ))}
            <SectionTitle>Galeri beranda</SectionTitle>
            <GalleryForm gallery={query.data.gallery} />
        </Screen>
    );
}

function SegmentForm({
    segment,
    rules,
}: {
    segment: Segment;
    rules: Data['imageRules'];
}) {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [values, setValues] = useState(segment);
    const [image, setImage] = useState<{ part: Blob; uri: string } | null>(
        null,
    );
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);
    const set = (key: keyof Segment) => (text: string) =>
        setValues((v) => ({ ...v, [key]: text }));

    const save = async (removeImage = false) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const body = new FormData();
            for (const k of [
                'eyebrow',
                'title',
                'text',
                'button_label',
                'button_href',
                'align',
            ] as const) {
                body.append(k, values[k] ?? '');
            }
            body.append('is_active', values.is_active ? '1' : '0');
            if (removeImage) body.append('remove_image', '1');
            if (image) body.append('image', image.part);
            await kelola<Saved>(`/landing/segmen/${segment.key}`, {
                method: 'POST',
                body,
            });
            setMessage(`${segment.label} tersimpan.`);
            setImage(null);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'landing'],
            });
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    const preview = image?.uri ?? segment.image_url;

    return (
        <View style={{ gap: space.sm }}>
            <MenuList
                title={segment.label}
                footer={`Saran ${rules.recommended}, minimal ${rules.minWidth} × ${rules.minHeight} px, maks. ${rules.maxMb} MB.`}
            >
                <MenuItem
                    thumb={preview ?? undefined}
                    icon="image-outline"
                    tone="sky"
                    title={preview ? 'Ganti gambar' : 'Pilih gambar'}
                    onPress={async () =>
                        setImage(
                            (await pickPicture(1920, { aspect: [16, 9] })) ??
                                image,
                        )
                    }
                />
                {segment.image_url && !image ? (
                    <MenuItem
                        icon="trash-outline"
                        danger
                        title="Hapus gambar"
                        onPress={() => void save(true)}
                    />
                ) : null}
            </MenuList>
            {error?.field('image') ? (
                <Notice tone="error">{error.field('image')}</Notice>
            ) : null}
            <Panel>
                <Field
                    label="Label kecil"
                    value={values.eyebrow}
                    onChangeText={set('eyebrow')}
                    maxLength={60}
                    error={error?.field('eyebrow')}
                />
                <Field
                    label="Judul"
                    value={values.title}
                    onChangeText={set('title')}
                    maxLength={120}
                    error={error?.field('title')}
                />
                <Field
                    label="Teks"
                    value={values.text}
                    onChangeText={set('text')}
                    maxLength={600}
                    multiline
                    error={error?.field('text')}
                />
                <Field
                    label="Teks tombol"
                    value={values.button_label}
                    onChangeText={set('button_label')}
                    maxLength={40}
                    error={error?.field('button_label')}
                />
                <Field
                    label="Tautan tombol"
                    value={values.button_href}
                    onChangeText={set('button_href')}
                    placeholder="/halaman atau https://…"
                    autoCapitalize="none"
                    keyboardType="url"
                    error={error?.field('button_href')}
                />
                <View style={{ gap: space.sm }}>
                    <View style={{ marginLeft: 2 }}>
                        <Label>Posisi teks</Label>
                    </View>
                    <Segmented
                        options={[
                            { value: 'left', label: 'Kiri' },
                            { value: 'center', label: 'Tengah' },
                            { value: 'right', label: 'Kanan' },
                        ]}
                        value={values.align}
                        onChange={(align) =>
                            setValues((v) => ({ ...v, align }))
                        }
                    />
                </View>
                <Toggle
                    label="Tampilkan di beranda"
                    value={values.is_active}
                    onChange={(is_active) =>
                        setValues((v) => ({ ...v, is_active }))
                    }
                />
                {failure ? (
                    <Notice tone="error" island>
                        {failure}
                    </Notice>
                ) : null}
                {message ? <Notice tone="success">{message}</Notice> : null}
                <Button
                    title="Simpan"
                    loading={busy}
                    onPress={() => void save()}
                />
            </Panel>
        </View>
    );
}

function GalleryForm({ gallery }: { gallery: Data['gallery'] }) {
    const [albumId, setAlbumId] = useState(
        gallery.albumId ? String(gallery.albumId) : 'latest',
    );
    const [layout, setLayout] = useState(gallery.layout);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    return (
        <Panel tone="sky">
            <Select
                label="Album yang tampil"
                value={albumId}
                options={[
                    { value: 'latest', label: 'Otomatis: album terbaru' },
                    ...gallery.albums.map((a) => ({
                        value: String(a.id),
                        label: a.title,
                    })),
                ]}
                onChange={setAlbumId}
            />
            <Body size={13}>Tata letak</Body>
            <Chips
                options={[
                    { value: 'grid', label: 'Grid' },
                    { value: 'carousel', label: 'Carousel' },
                    { value: 'masonry', label: 'Masonry' },
                ]}
                value={layout}
                onChange={setLayout}
            />
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
            <Button
                title="Simpan galeri"
                loading={busy}
                onPress={async () => {
                    setBusy(true);
                    setFailure(null);
                    try {
                        const saved = await kelola<Saved>('/landing/galeri', {
                            method: 'POST',
                            body: {
                                album_id:
                                    albumId === 'latest'
                                        ? null
                                        : Number(albumId),
                                layout,
                            },
                        });
                        setMessage(saved.message);
                    } catch (e) {
                        setFailure(errorText(e));
                    } finally {
                        setBusy(false);
                    }
                }}
            />
        </Panel>
    );
}
