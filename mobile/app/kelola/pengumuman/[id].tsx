import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import {
    Button,
    ErrorState,
    Field,
    Loading,
    Notice,
    Screen,
    Toggle,
} from '@/components/ui';
import { DateField } from '@/components/date-picker';
import { ApiError } from '@/lib/api';
import { kelola, type Saved } from '@/lib/kelola';

type Data = {
    announcement: {
        title: string;
        body: string;
        isPinned: boolean;
        isPublished: boolean;
        publishedOn: string;
        expiresOn: string | null;
    } | null;
    today?: string;
};

export default function AnnouncementForm() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const isNew = id === 'baru';
    const queryClient = useQueryClient();
    const form = useQuery({
        queryKey: ['kelola', 'pengumuman-form', id],
        queryFn: () =>
            kelola<Data>(isNew ? '/pengumuman/baru' : `/pengumuman/${id}`),
    });
    const [values, setValues] = useState({
        title: '',
        body: '',
        published_on: '',
        expires_on: '',
    });
    const [pinned, setPinned] = useState(false);
    const [published, setPublished] = useState(true);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const a = form.data?.announcement;
        setValues({
            title: a?.title ?? '',
            body: a?.body ?? '',
            published_on: a?.publishedOn ?? form.data?.today ?? '',
            expires_on: a?.expiresOn ?? '',
        });
        setPinned(a?.isPinned ?? false);
        setPublished(a?.isPublished ?? true);
    }, [form.data]);

    const set = (key: keyof typeof values) => (text: string) =>
        setValues((v) => ({ ...v, [key]: text }));

    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            await kelola<Saved>(isNew ? '/pengumuman' : `/pengumuman/${id}`, {
                method: isNew ? 'POST' : 'PUT',
                body: {
                    ...values,
                    expires_on: values.expires_on || null,
                    is_pinned: pinned,
                    is_published: published,
                },
            });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'pengumuman'],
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

    return (
        <Screen>
            <Stack.Screen
                options={{
                    title: isNew ? 'Pengumuman baru' : 'Ubah pengumuman',
                }}
            />
            <Field
                label="Judul"
                value={values.title}
                onChangeText={set('title')}
                error={error?.field('title')}
            />
            <Field
                label="Isi"
                multiline
                value={values.body}
                onChangeText={set('body')}
                error={error?.field('body')}
                hint="Enter dua kali untuk paragraf baru."
            />
            <DateField
                label="Tayang mulai"
                value={values.published_on}
                onChangeText={set('published_on')}
                error={error?.field('published_on')}
            />
            <DateField
                label="Berakhir"
                optional
                value={values.expires_on}
                onChangeText={set('expires_on')}
                error={error?.field('expires_on')}
            />
            <Toggle
                label="Sematkan di paling atas"
                value={pinned}
                onChange={setPinned}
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
