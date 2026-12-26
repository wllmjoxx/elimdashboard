import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Captcha } from '@/components/Captcha';
import {
    Body,
    Button,
    Field,
    Heading,
    Notice,
    Panel,
    Screen,
    Select,
} from '@/components/ui';
import { PageTop } from '@/components/top-bar';
import { api, ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import { useAppConfig } from '@/lib/config';
import { sf, space, usePalette } from '@/theme';

interface Form {
    prefill: {
        full_name: string | null;
        phone: string | null;
        address: string | null;
        age: number | null;
    } | null;
    remaining: number | null;
}

const empty = {
    full_name: '',
    age: '',
    phone: '',
    address: '',
    body: '',
    category: '',
};

/**
 * Form Doa (PRD 4.6). Members get their data filled in and a weekly limit;
 * guests pass the captcha.
 */
/** Small heading inside a form group. */
function SectionLabel({ children }: { children: string }) {
    const c = usePalette();

    return (
        <Text style={{ ...sf.uiBold, fontSize: 15, color: c.text }}>
            {children}
        </Text>
    );
}

export default function PrayerScreen() {
    const { user } = useSession();
    const config = useAppConfig();
    const queryClient = useQueryClient();
    const form = useQuery({
        queryKey: ['prayer-form', user?.id ?? 0],
        queryFn: () => api<Form>('/prayer/form'),
    });
    const [values, setValues] = useState(empty);
    const [captcha, setCaptcha] = useState<string | null>(null);
    const [sent, setSent] = useState<string | null>(null);

    useEffect(() => {
        const prefill = form.data?.prefill;

        if (prefill) {
            setValues((current) => ({
                ...current,
                full_name: prefill.full_name ?? '',
                phone: prefill.phone ?? '',
                address: prefill.address ?? '',
                age: prefill.age ? String(prefill.age) : '',
            }));
        }
    }, [form.data]);

    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/prayer', {
                method: 'POST',
                body: {
                    ...values,
                    age: values.age ? Number(values.age) : null,
                    captcha_token: captcha,
                },
            }),
        onSuccess: (result) => {
            setSent(result.message);
            setValues((current) => ({ ...current, body: '', category: '' }));
            void queryClient.invalidateQueries({ queryKey: ['prayer-form'] });
            void queryClient.invalidateQueries({
                queryKey: ['prayer-history'],
            });
        },
    });

    const error = send.error instanceof ApiError ? send.error : null;
    const set = (key: keyof typeof empty) => (text: string) =>
        setValues((current) => ({ ...current, [key]: text }));
    const siteKey = !user ? config.data?.captchaSiteKey : null;
    const limitReached = form.data?.remaining === 0;

    return (
        <Screen top>
            <PageTop title="Doa" />
            <Heading>Butuh didoakan?</Heading>
            <Body muted>
                Tim Doa GGP Elim mendoakan setiap pokok doa yang masuk setiap
                minggu. Isi pokok doa dijaga kerahasiaannya.
            </Body>

            {sent ? (
                <Notice tone="success" stay>
                    {sent}
                </Notice>
            ) : null}
            {user &&
            form.data?.remaining !== null &&
            form.data?.remaining !== undefined ? (
                <Notice>
                    {limitReached
                        ? 'Anda sudah mengirim batas pokok doa minggu ini. Silakan kirim lagi minggu depan.'
                        : `Sisa ${form.data.remaining} pokok doa minggu ini.`}
                </Notice>
            ) : null}

            {/* Grouped like iOS forms: who it is from, then the prayer. */}
            <Panel>
                <SectionLabel>Data diri</SectionLabel>
                <Field
                    label="Nama lengkap"
                    placeholder="Nama Anda"
                    value={values.full_name}
                    onChangeText={set('full_name')}
                    error={error?.field('full_name')}
                    autoComplete="name"
                />
                <View style={{ flexDirection: 'row', gap: space.md }}>
                    <View style={{ flex: 1 }}>
                        <Field
                            label="Usia"
                            placeholder="Opsional"
                            value={values.age}
                            onChangeText={set('age')}
                            keyboardType="number-pad"
                            error={error?.field('age')}
                        />
                    </View>
                    <View style={{ flex: 2 }}>
                        <Field
                            label="Nomor HP/WA"
                            placeholder="Opsional"
                            value={values.phone}
                            onChangeText={set('phone')}
                            keyboardType="phone-pad"
                            error={error?.field('phone')}
                        />
                    </View>
                </View>
                <Field
                    label="Alamat"
                    placeholder="Opsional"
                    value={values.address}
                    onChangeText={set('address')}
                    error={error?.field('address')}
                />
            </Panel>

            <Panel>
                <SectionLabel>Pokok doa</SectionLabel>
                <Select
                    label="Kategori"
                    placeholder="Pilih kategori"
                    options={config.data?.prayer.categories ?? []}
                    value={values.category || null}
                    onChange={set('category')}
                />
                {error?.field('category') ? (
                    <Notice tone="error">{error.field('category')}</Notice>
                ) : null}
                <Field
                    label="Isi pokok doa"
                    placeholder="Tuliskan apa yang ingin didoakan"
                    value={values.body}
                    onChangeText={set('body')}
                    multiline
                    error={error?.field('body')}
                />
            </Panel>

            {siteKey ? (
                <Captcha siteKey={siteKey} onToken={setCaptcha} />
            ) : null}
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error">{error.message}</Notice>
            ) : null}
            {error?.field('captcha_token') ? (
                <Notice tone="error">{error.field('captcha_token')}</Notice>
            ) : null}

            <Button
                title="Kirim pokok doa"
                onPress={() => send.mutate()}
                loading={send.isPending}
                disabled={limitReached || (!!siteKey && !captcha)}
            />

            {user ? (
                <Button
                    title="Riwayat doa saya"
                    variant="outline"
                    onPress={() => router.push('/riwayat-doa')}
                />
            ) : (
                <Button
                    title="Masuk untuk melihat riwayat doa"
                    variant="outline"
                    onPress={() => router.push('/masuk')}
                />
            )}
        </Screen>
    );
}
