import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button, Empty, Field, Notice, Select } from '@/components/ui';
import { SideBySide, SignInCard } from '@/components/ember';
import { api, ApiError } from '@/lib/api';
import { useAppConfig } from '@/lib/config';

/**
 * Registration (PRD 4.4): no password yet; Admin approves first and the
 * member then gets an email to create one, or signs in with an email code.
 */
export default function RegisterScreen() {
    const config = useAppConfig();
    const [values, setValues] = useState({
        name: '',
        email: '',
        phone: '',
        church_id: '',
    });
    const register = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/auth/register', {
                method: 'POST',
                body: { ...values, church_id: Number(values.church_id) },
            }),
    });
    const error = register.error instanceof ApiError ? register.error : null;
    const set = (key: keyof typeof values) => (text: string) =>
        setValues((current) => ({ ...current, [key]: text }));

    useEffect(() => {
        if (config.data?.defaultChurchId && !values.church_id) {
            setValues((current) => ({
                ...current,
                church_id: String(config.data.defaultChurchId),
            }));
        }
    }, [config.data, values.church_id]);

    if (register.isSuccess) {
        return (
            <SignInCard title="Pendaftaran terkirim">
                <Empty icon="checkmark-circle-outline">
                    {register.data.message}
                </Empty>
                <Button title="Kembali" onPress={() => router.back()} />
            </SignInCard>
        );
    }

    const churches = config.data?.churches ?? [];

    return (
        <SignInCard title="Daftar" detail="Akun aktif setelah disetujui Admin.">
            <Field
                label="Nama lengkap"
                value={values.name}
                onChangeText={set('name')}
                autoComplete="name"
                error={error?.field('name')}
            />
            <Field
                label="Email"
                value={values.email}
                onChangeText={set('email')}
                keyboardType="email-address"
                autoCapitalize="none"
                error={error?.field('email')}
            />
            <Field
                label="Nomor HP"
                placeholder="Opsional"
                value={values.phone}
                onChangeText={set('phone')}
                keyboardType="phone-pad"
                error={error?.field('phone')}
            />
            {churches.length > 1 ? (
                <>
                    <Select
                        label="Cabang"
                        placeholder="Pilih cabang"
                        options={churches.map((church) => ({
                            value: String(church.id),
                            label: church.name,
                        }))}
                        value={values.church_id || null}
                        onChange={set('church_id')}
                    />
                </>
            ) : null}
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error" island>
                    {error.message}
                </Notice>
            ) : null}
            <Button
                title="Daftar"
                onPress={() => register.mutate()}
                loading={register.isPending}
            />
            <SideBySide
                items={[
                    {
                        title: 'Sudah punya akun? Masuk',
                        onPress: () => router.replace('/masuk'),
                    },
                ]}
            />
        </SignInCard>
    );
}
