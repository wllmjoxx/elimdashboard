import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    ErrorState,
    Field,
    FormButtons,
    Heading,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Pill,
    Screen,
    Toggle,
} from '@/components/ui';
import { DateField } from '@/components/date-picker';
import { ApiError } from '@/lib/api';
import {
    confirm,
    errorText,
    kelola,
    photoPart,
    type Saved,
} from '@/lib/kelola';
import { startUpload } from '@/lib/uploads';
import { radius, space } from '@/theme';

type Photo = {
    id: number;
    thumbnailUrl: string;
    caption: string | null;
    isActive: boolean;
    canEdit: boolean;
};

type Data = {
    album: {
        id: number;
        title: string;
        description: string | null;
        eventDate: string | null;
        eventDateLabel: string | null;
        isActive: boolean;
    };
    photos: Photo[];
    can: { manage: boolean; upload: boolean };
    uploadRules: { maxFiles: number; maxMb: number; minSide: number };
};

/** One album: upload photos from the phone, hide or remove them. */
export default function AlbumAdmin() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const queryClient = useQueryClient();
    const album = useQuery({
        queryKey: ['kelola', 'album', id],
        queryFn: () => kelola<Data>(`/galeri/${id}`),
    });
    const [selected, setSelected] = useState<Photo | null>(null);
    const [editing, setEditing] = useState(false);
    const [values, setValues] = useState({
        title: '',
        description: '',
        event_date: '',
    });
    const [active, setActive] = useState(true);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    const refresh = () =>
        Promise.all([
            queryClient.invalidateQueries({
                queryKey: ['kelola', 'album', id],
            }),
            queryClient.invalidateQueries({ queryKey: ['kelola', 'galeri'] }),
        ]);

    const run = async (fn: () => Promise<Saved>) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const saved = await fn();
            setMessage(saved.message);
            await refresh();
            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    const [caption, setCaption] = useState('');

    const move = (direction: 'up' | 'down') =>
        selected
            ? run(() =>
                  kelola<Saved>(`/galeri/${id}/foto/${selected.id}/pindah`, {
                      method: 'POST',
                      body: { direction },
                  }),
              )
            : Promise.resolve(false);

    const upload = async () => {
        const max = album.data?.uploadRules.maxFiles ?? 20;
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: max,
            quality: 0.9,
        });
        if (result.canceled || result.assets.length === 0) return;
        const body = new FormData();
        result.assets.forEach((asset) =>
            body.append('photos[]', photoPart(asset)),
        );
        // Runs in the background (tray above the tabs): the admin may leave
        // this screen while the photos upload.
        startUpload({
            path: `/kelola/galeri/${id}/foto`,
            body,
            label: `Galeri · ${album.data?.album.title ?? ''}`,
            fileName:
                result.assets.length === 1
                    ? (result.assets[0]?.fileName ?? 'Foto')
                    : `${result.assets.length} foto`,
            size: result.assets.reduce(
                (sum, asset) => sum + (asset.fileSize ?? 0),
                0,
            ),
            returnTo: `/kelola/galeri/${id}`,
        })
            .then(() =>
                Promise.all([
                    queryClient.invalidateQueries({
                        queryKey: ['kelola', 'album', id],
                    }),
                    queryClient.invalidateQueries({
                        queryKey: ['kelola', 'galeri'],
                    }),
                ]),
            )
            .catch(() => {
                // Shown in the upload tray.
            });
    };

    if (album.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (album.isError)
        return (
            <Screen>
                <ErrorState
                    error={album.error}
                    onRetry={() => void album.refetch()}
                />
            </Screen>
        );
    const data = album.data;

    return (
        <Screen
            refreshing={album.isRefetching}
            onRefresh={() => void album.refetch()}
        >
            <Stack.Screen options={{ title: data.album.title }} />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {error ? (
                <Notice tone="error" island>
                    {Object.values(error.errors)[0]?.[0] ?? error.message}
                </Notice>
            ) : null}

            {editing ? (
                <Panel>
                    <Field
                        label="Judul album"
                        value={values.title}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, title: t }))
                        }
                    />
                    <DateField
                        label="Tanggal kegiatan"
                        optional
                        value={values.event_date}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, event_date: t }))
                        }
                    />
                    <Field
                        label="Keterangan"
                        placeholder="Opsional"
                        value={values.description}
                        onChangeText={(t) =>
                            setValues((v) => ({ ...v, description: t }))
                        }
                    />
                    <Toggle
                        label="Tampilkan"
                        value={active}
                        onChange={setActive}
                    />
                    <FormButtons
                        busy={busy}
                        onCancel={() => setEditing(false)}
                        onSave={async () => {
                            if (
                                await run(() =>
                                    kelola<Saved>(`/galeri/${id}`, {
                                        method: 'PUT',
                                        body: {
                                            ...values,
                                            event_date:
                                                values.event_date || null,
                                            is_active: active,
                                        },
                                    }),
                                )
                            )
                                setEditing(false);
                        }}
                    />
                </Panel>
            ) : (
                <>
                    <Panel>
                        {!data.album.isActive ? (
                            <Pill tone="muted">Disembunyikan</Pill>
                        ) : null}
                        <Heading size={20}>{data.album.title}</Heading>
                        <Body muted size={14}>
                            {data.photos.length} foto
                            {data.album.eventDateLabel
                                ? ` · ${data.album.eventDateLabel}`
                                : ''}
                        </Body>
                        {data.album.description ? (
                            <Body size={15}>{data.album.description}</Body>
                        ) : null}
                    </Panel>
                    {data.can.upload || data.can.manage ? (
                        <MenuList
                            footer={`Maks. ${data.uploadRules.maxFiles} foto sekali unggah, ${data.uploadRules.maxMb} MB per foto.`}
                        >
                            {data.can.upload ? (
                                <MenuItem
                                    icon="cloud-upload-outline"
                                    tone="flame"
                                    title="Unggah foto"
                                    value={busy ? 'Mengunggah…' : undefined}
                                    onPress={() => void upload()}
                                />
                            ) : null}
                            {data.can.manage ? (
                                <MenuItem
                                    icon="create-outline"
                                    tone="sky"
                                    title="Ubah album"
                                    onPress={() => {
                                        setValues({
                                            title: data.album.title,
                                            description:
                                                data.album.description ?? '',
                                            event_date:
                                                data.album.eventDate ?? '',
                                        });
                                        setActive(data.album.isActive);
                                        setEditing(true);
                                    }}
                                />
                            ) : null}
                            {data.can.manage ? (
                                <MenuItem
                                    icon="trash-outline"
                                    danger
                                    title="Hapus album"
                                    onPress={() =>
                                        confirm(
                                            'Hapus album?',
                                            'Album dan semua fotonya akan dihapus.',
                                            'Hapus',
                                            async () => {
                                                if (
                                                    await run(() =>
                                                        kelola<Saved>(
                                                            `/galeri/${id}`,
                                                            {
                                                                method: 'DELETE',
                                                            },
                                                        ),
                                                    )
                                                )
                                                    router.back();
                                            },
                                        )
                                    }
                                />
                            ) : null}
                        </MenuList>
                    ) : null}
                </>
            )}

            {selected ? (
                <Panel tone="sky">
                    <Image
                        source={selected.thumbnailUrl}
                        style={{
                            width: '100%',
                            aspectRatio: 4 / 3,
                            borderRadius: radius.field,
                        }}
                        contentFit="cover"
                    />
                    <Field
                        label="Keterangan foto"
                        value={caption}
                        onChangeText={setCaption}
                        error={error?.field('caption')}
                    />
                    <Actions>
                        <Button
                            size="sm"
                            icon="checkmark"
                            title="Simpan"
                            loading={busy}
                            onPress={() =>
                                void run(() =>
                                    kelola<Saved>(
                                        `/galeri/${id}/foto/${selected.id}`,
                                        {
                                            method: 'PUT',
                                            body: {
                                                caption: caption || null,
                                                is_active: selected.isActive,
                                            },
                                        },
                                    ),
                                )
                            }
                        />
                        {data.can.manage ? (
                            <>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon="arrow-back"
                                    title="Maju"
                                    onPress={() => void move('up')}
                                />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon="arrow-forward"
                                    title="Mundur"
                                    onPress={() => void move('down')}
                                />
                            </>
                        ) : null}
                        <Button
                            size="sm"
                            variant="outline"
                            icon={
                                selected.isActive
                                    ? 'eye-off-outline'
                                    : 'eye-outline'
                            }
                            title={
                                selected.isActive ? 'Sembunyikan' : 'Tampilkan'
                            }
                            onPress={async () => {
                                if (
                                    await run(() =>
                                        kelola<Saved>(
                                            `/galeri/${id}/foto/${selected.id}`,
                                            {
                                                method: 'PUT',
                                                body: {
                                                    caption: selected.caption,
                                                    is_active:
                                                        !selected.isActive,
                                                },
                                            },
                                        ),
                                    )
                                )
                                    setSelected(null);
                            }}
                        />
                        <Button
                            size="sm"
                            variant="danger"
                            icon="trash-outline"
                            title="Hapus foto"
                            onPress={() =>
                                confirm(
                                    'Hapus foto?',
                                    'Foto ini akan dihapus.',
                                    'Hapus',
                                    async () => {
                                        if (
                                            await run(() =>
                                                kelola<Saved>(
                                                    `/galeri/${id}/foto/${selected.id}`,
                                                    { method: 'DELETE' },
                                                ),
                                            )
                                        )
                                            setSelected(null);
                                    },
                                )
                            }
                        />
                        <Button
                            size="sm"
                            variant="outline"
                            title="Tutup"
                            onPress={() => setSelected(null)}
                        />
                    </Actions>
                </Panel>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                {data.photos.map((photo) => (
                    <Pressable
                        key={photo.id}
                        accessibilityRole="button"
                        accessibilityLabel={photo.caption ?? 'Foto'}
                        disabled={!photo.canEdit}
                        onPress={() => {
                            setSelected(photo);
                            setCaption(photo.caption ?? '');
                        }}
                        style={{
                            width: '32.6%',
                            aspectRatio: 1,
                            opacity: photo.isActive ? 1 : 0.4,
                        }}
                    >
                        <Image
                            source={photo.thumbnailUrl}
                            style={{ flex: 1, borderRadius: 8 }}
                            contentFit="cover"
                        />
                    </Pressable>
                ))}
            </View>
            {data.photos.length === 0 ? (
                <Body muted>Belum ada foto.</Body>
            ) : null}
            <View style={{ height: space.lg }} />
        </Screen>
    );
}
