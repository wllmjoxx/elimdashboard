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
    devotional: {
        id: number;
        title: string;
        scriptureRef: string;
        scriptureText: string | null;
        body: string;
        publishDate: string;
        status: string;
    } | null;
    defaultDate: string;
    canPublish: boolean;
};

/** Write or edit a devotional; Admin can publish right away. */
export default function DevotionalForm() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const isNew = id === 'baru';
    const queryClient = useQueryClient();
    const form = useQuery({
        queryKey: ['kelola', 'renungan-form', id],
        queryFn: () =>
            kelola<Data>(isNew ? '/renungan/baru' : `/renungan/${id}`),
    });
    const [values, setValues] = useState({
        title: '',
        scripture_ref: '',
        scripture_text: '',
        body: '',
        publish_date: '',
    });
    const [publish, setPublish] = useState(false);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const d = form.data;
        if (!d) return;
        setValues({
            title: d.devotional?.title ?? '',
            scripture_ref: d.devotional?.scriptureRef ?? '',
            scripture_text: d.devotional?.scriptureText ?? '',
            body: d.devotional?.body ?? '',
            publish_date: d.devotional?.publishDate ?? d.defaultDate,
        });
        setPublish(d.devotional ? d.devotional.status !== 'draft' : false);
    }, [form.data]);

    const set = (key: keyof typeof values) => (text: string) =>
        setValues((v) => ({ ...v, [key]: text }));

    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            await kelola<Saved>(isNew ? '/renungan' : `/renungan/${id}`, {
                method: isNew ? 'POST' : 'PUT',
                body: {
                    ...values,
                    publish: form.data?.canPublish ? publish : false,
                },
            });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'renungan'],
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
                options={{ title: isNew ? 'Tulis renungan' : 'Ubah renungan' }}
            />
            <Field
                label="Judul"
                value={values.title}
                onChangeText={set('title')}
                error={error?.field('title')}
            />
            <Field
                label="Ayat rujukan"
                placeholder="Yohanes 3:16"
                value={values.scripture_ref}
                onChangeText={set('scripture_ref')}
                error={error?.field('scripture_ref')}
            />
            <Field
                label="Bunyi ayat"
                placeholder="Opsional"
                multiline
                value={values.scripture_text}
                onChangeText={set('scripture_text')}
                error={error?.field('scripture_text')}
            />
            <Field
                label="Isi renungan"
                multiline
                value={values.body}
                onChangeText={set('body')}
                error={error?.field('body')}
                hint="Enter dua kali untuk paragraf baru."
            />
            <DateField
                label="Tanggal terbit"
                value={values.publish_date}
                onChangeText={set('publish_date')}
                error={error?.field('publish_date')}
            />
            {form.data?.canPublish ? (
                <Toggle
                    label="Terbitkan"
                    hint="Matikan untuk menyimpan sebagai draf."
                    value={publish}
                    onChange={setPublish}
                />
            ) : (
                <Notice>Admin meninjau renungan sebelum terbit.</Notice>
            )}
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error" island>
                    {error.message}
                </Notice>
            ) : null}
            <Button title="Simpan" loading={busy} onPress={() => void save()} />
        </Screen>
    );
}
