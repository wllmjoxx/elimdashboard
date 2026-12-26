import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { Captcha } from '@/components/Captcha';
import {
    Body,
    Button,
    Empty,
    Field,
    Notice,
    Screen,
    Select,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { useAppConfig } from '@/lib/config';

/**
 * Anonymous testimony (PRD 4.7): no account or device is linked to it.
 */
export default function SendTestimonyScreen() {
    const config = useAppConfig();
    const [values, setValues] = useState({
        title: '',
        body: '',
        category: '',
        display_name: '',
    });
    const [captcha, setCaptcha] = useState<string | null>(null);
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/testimonies', {
                method: 'POST',
                body: { ...values, captcha_token: captcha },
            }),
    });
    const error = send.error instanceof ApiError ? send.error : null;
    const set = (key: keyof typeof values) => (text: string) =>
        setValues((current) => ({ ...current, [key]: text }));
    const siteKey = config.data?.captchaSiteKey;

    if (send.isSuccess) {
        return (
            <Screen>
                <Empty icon="checkmark-circle-outline">
                    {send.data.message}
                </Empty>
            </Screen>
        );
    }

    return (
        <Screen>
            <Body muted>
                Kesaksian dikirim tanpa nama akun. Tulis nama tampilan bila
                ingin, atau biarkan kosong (Anonim).
            </Body>
            <Field
                label="Judul"
                value={values.title}
                onChangeText={set('title')}
                error={error?.field('title')}
            />
            <Select
                label="Kategori"
                placeholder="Pilih kategori"
                options={config.data?.testimonies.categories ?? []}
                value={values.category || null}
                onChange={set('category')}
            />
            {error?.field('category') ? (
                <Notice tone="error">{error.field('category')}</Notice>
            ) : null}
            <Field
                label="Kesaksian"
                value={values.body}
                onChangeText={set('body')}
                multiline
                error={error?.field('body')}
            />
            <Field
                label="Nama tampilan"
                placeholder="Opsional"
                value={values.display_name}
                onChangeText={set('display_name')}
                error={error?.field('display_name')}
            />
            {siteKey ? (
                <Captcha siteKey={siteKey} onToken={setCaptcha} />
            ) : null}
            {error?.field('captcha_token') ? (
                <Notice tone="error">{error.field('captcha_token')}</Notice>
            ) : null}
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error" island>
                    {error.message}
                </Notice>
            ) : null}
            <Button
                title="Kirim kesaksian"
                onPress={() => send.mutate()}
                loading={send.isPending}
                disabled={!!siteKey && !captcha}
            />
        </Screen>
    );
}
