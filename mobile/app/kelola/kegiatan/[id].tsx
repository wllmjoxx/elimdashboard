import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Field,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
    Segmented,
    Toggle,
} from '@/components/ui';
import { DateField, TimeField } from '@/components/date-picker';
import { ApiError } from '@/lib/api';
import { kelola, photoPart, type Saved } from '@/lib/kelola';
import { radius, space } from '@/theme';

type Data = {
    event: {
        title: string;
        summary: string | null;
        body: string | null;
        location: string | null;
        meetingUrl: string | null;
        startsAt: string;
        endsAt: string | null;
        registrationUrl: string | null;
        isPublished: boolean;
        imageUrl: string | null;
    } | null;
};

const split = (value: string | null | undefined) =>
    value ? value.split('T') : ['', ''];

/** New or edited event, with an optional cover picture. */
export default function EventForm() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const isNew = id === 'baru';
    const queryClient = useQueryClient();
    const form = useQuery({
        queryKey: ['kelola', 'kegiatan-form', id],
        queryFn: () =>
            kelola<Data>(isNew ? '/kegiatan/baru' : `/kegiatan/${id}`),
    });
    const [values, setValues] = useState({
        title: '',
        summary: '',
        body: '',
        location: '',
        meeting_url: '',
        start_date: '',
        start_time: '',
        end_date: '',
        end_time: '',
        registration_url: '',
    });
    const [place, setPlace] = useState<'onsite' | 'online' | 'both'>('onsite');
    const [published, setPublished] = useState(true);
    const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(
        null,
    );
    const [removeImage, setRemoveImage] = useState(false);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const e = form.data?.event;
        const [sd, st] = split(e?.startsAt);
        const [ed, et] = split(e?.endsAt);
        setValues({
            title: e?.title ?? '',
            summary: e?.summary ?? '',
            body: e?.body ?? '',
            location: e?.location ?? '',
            meeting_url: e?.meetingUrl ?? '',
            start_date: sd ?? '',
            start_time: st ?? '',
            end_date: ed ?? '',
            end_time: et ?? '',
            registration_url: e?.registrationUrl ?? '',
        });
        setPlace(e?.meetingUrl ? (e.location ? 'both' : 'online') : 'onsite');
        setPublished(e?.isPublished ?? true);
    }, [form.data]);

    const set = (key: keyof typeof values) => (text: string) =>
        setValues((v) => ({ ...v, [key]: text }));

    const pick = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.85,
        });
        if (!result.canceled && result.assets[0]) {
            setPhoto(result.assets[0]);
            setRemoveImage(false);
        }
    };

    const save = async () => {
        setBusy(true);
        setError(null);
        const body = new FormData();
        if (!isNew) body.append('_method', 'PUT');
        body.append('title', values.title);
        body.append('summary', values.summary);
        body.append('body', values.body);
        body.append('location', place === 'online' ? '' : values.location);
        body.append(
            'meeting_url',
            place === 'onsite' ? '' : values.meeting_url,
        );
        body.append(
            'starts_at',
            values.start_date
                ? `${values.start_date}T${values.start_time || '00:00'}`
                : '',
        );
        body.append(
            'ends_at',
            values.end_date
                ? `${values.end_date}T${values.end_time || '00:00'}`
                : '',
        );
        body.append('registration_url', values.registration_url);
        body.append('is_published', published ? '1' : '0');
        body.append('remove_image', removeImage ? '1' : '0');
        if (photo) body.append('image', photoPart(photo));

        try {
            await kelola<Saved>(isNew ? '/kegiatan' : `/kegiatan/${id}`, {
                method: 'POST',
                body,
            });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'kegiatan'],
            });
            router.back();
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

    if (form.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (form.isError)
        return (
            <Screen>
                <ErrorState
                    error={form.error}
                    onRetry={() => void form.refetch()}
                />
            </Screen>
        );

    const preview =
        photo?.uri ?? (removeImage ? null : form.data?.event?.imageUrl);

    return (
        <Screen>
            <Stack.Screen
                options={{ title: isNew ? 'Kegiatan baru' : 'Ubah kegiatan' }}
            />
            {preview ? (
                <Image
                    source={preview}
                    style={{
                        width: '100%',
                        aspectRatio: 16 / 9,
                        borderRadius: radius.card,
                    }}
                    contentFit="cover"
                />
            ) : null}
            <MenuList title="Poster">
                <MenuItem
                    icon="image-outline"
                    title={preview ? 'Ganti gambar' : 'Pilih gambar'}
                    onPress={() => void pick()}
                />
                {preview ? (
                    <MenuItem
                        icon="trash-outline"
                        danger
                        title="Hapus gambar"
                        onPress={() => {
                            setPhoto(null);
                            setRemoveImage(true);
                        }}
                    />
                ) : null}
            </MenuList>
            {error?.field('image') ? (
                <Notice tone="error">{error.field('image')}</Notice>
            ) : null}
            <Field
                label="Judul"
                value={values.title}
                onChangeText={set('title')}
                error={error?.field('title')}
            />
            <Field
                label="Ringkasan"
                placeholder="Opsional"
                value={values.summary}
                onChangeText={set('summary')}
                error={error?.field('summary')}
            />
            <Field
                label="Keterangan"
                placeholder="Opsional"
                multiline
                value={values.body}
                onChangeText={set('body')}
                error={error?.field('body')}
            />
            <View style={{ gap: space.sm }}>
                <Body size={14}>Tempat</Body>
                <Segmented
                    options={[
                        { value: 'onsite' as const, label: 'Di tempat' },
                        { value: 'online' as const, label: 'Online' },
                        { value: 'both' as const, label: 'Keduanya' },
                    ]}
                    value={place}
                    onChange={setPlace}
                />
            </View>
            {place !== 'online' ? (
                <Field
                    label="Lokasi"
                    placeholder="Gedung GGP Elim Ciputat"
                    value={values.location}
                    onChangeText={set('location')}
                    error={error?.field('location')}
                />
            ) : null}
            {place !== 'onsite' ? (
                <Field
                    label="Link meeting"
                    placeholder="https://zoom.us/j/…"
                    value={values.meeting_url}
                    onChangeText={set('meeting_url')}
                    autoCapitalize="none"
                    keyboardType="url"
                    error={error?.field('meeting_url')}
                />
            ) : null}
            <DateField
                label="Tanggal mulai"
                value={values.start_date}
                onChangeText={set('start_date')}
                error={error?.field('starts_at')}
            />
            <TimeField
                label="Jam mulai"
                value={values.start_time}
                onChangeText={set('start_time')}
            />
            <DateField
                label="Tanggal selesai"
                optional
                value={values.end_date}
                onChangeText={set('end_date')}
                error={error?.field('ends_at')}
            />
            <TimeField
                label="Jam selesai"
                optional
                value={values.end_time}
                onChangeText={set('end_time')}
            />
            <Field
                label="Link pendaftaran"
                placeholder="Opsional"
                value={values.registration_url}
                onChangeText={set('registration_url')}
                autoCapitalize="none"
                keyboardType="url"
                error={error?.field('registration_url')}
            />
            <Toggle
                label="Tampilkan"
                hint="Matikan untuk menyimpan sebagai draf."
                value={published}
                onChange={setPublished}
            />
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error" island>
                    {error.message}
                </Notice>
            ) : null}
            <Button title="Simpan" loading={busy} onPress={() => void save()} />
        </Screen>
    );
}
