import { router } from 'expo-router';
import * as Device from 'expo-device';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';

import { Button, Field, Notice, Segmented } from '@/components/ui';
import { CodeField } from '@/components/code-field';
import { GoogleButton } from '@/components/google-button';
import { SideBySide, SignInCard } from '@/components/ember';
import { api, API_URL, ApiError } from '@/lib/api';
import { useAppConfig } from '@/lib/config';
import { askGoogle } from '@/lib/google';
import { afterSignIn } from '@/lib/portal';
import { useSession } from '@/lib/session';
import type { LoginResult } from '@/lib/types';

type Method = 'code' | 'password';
type Step = 'start' | 'code' | 'two-factor';

/**
 * Sign in with an email code (default, no password to remember, PRD 4.4)
 * or a password; accounts with two-factor confirm with their app code.
 */
export default function SignInScreen() {
    const { signIn } = useSession();
    const config = useAppConfig();
    const [method, setMethod] = useState<Method>('code');
    const [step, setStep] = useState<Step>('start');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [challenge, setChallenge] = useState('');
    const [useRecovery, setUseRecovery] = useState(false);
    const [google, setGoogle] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<ApiError | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const deviceName = Device.modelName ?? 'Ponsel';

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setError(null);

        try {
            await action();
        } catch (caught) {
            setError(
                caught instanceof ApiError
                    ? caught
                    : new ApiError(
                          caught instanceof Error
                              ? caught.message
                              : 'Terjadi kesalahan.',
                          0,
                      ),
            );
        } finally {
            setBusy(false);
        }
    };

    const finish = async (result: LoginResult) => {
        if (result.two_factor) {
            setChallenge(result.challenge);
            setCode('');
            setStep('two-factor');

            return;
        }

        await signIn(result.token, result.user);

        await afterSignIn();
    };

    const sendCode = () =>
        run(async () => {
            const response = await api<{ message: string }>('/auth/otp', {
                method: 'POST',
                body: { email },
            });
            setNotice(response.message);
            setCode('');
            setStep('code');
        });

    const withGoogle = async () => {
        setGoogle(true);
        await run(async () => {
            const answer = await askGoogle();
            if (!answer) return;
            await finish(
                await api<LoginResult>('/auth/google', {
                    method: 'POST',
                    body: { ...answer, device_name: deviceName },
                }),
            );
        });
        setGoogle(false);
    };
    // Sent as soon as the last box is filled; the button does the same.
    const verify = (entered: string) =>
        void run(async () =>
            finish(
                await api<LoginResult>('/auth/otp/verify', {
                    method: 'POST',
                    body: { email, code: entered, device_name: deviceName },
                }),
            ),
        );
    const confirm = (entered: string) =>
        void run(async () =>
            finish(
                await api<LoginResult>('/auth/two-factor', {
                    method: 'POST',
                    body: useRecovery
                        ? { challenge, recovery_code: entered }
                        : { challenge, code: entered },
                }),
            ),
        );

    if (step === 'two-factor') {
        return (
            <SignInCard
                title="Kode autentikasi"
                detail={
                    useRecovery
                        ? 'Masukkan salah satu kode pemulihan Anda.'
                        : 'Masukkan kode dari aplikasi autentikator.'
                }
            >
                {useRecovery ? (
                    <Field
                        label="Kode pemulihan"
                        value={code}
                        onChangeText={setCode}
                        autoCapitalize="none"
                        error={
                            error?.field('recovery_code') ??
                            error?.field('code') ??
                            error?.message
                        }
                    />
                ) : (
                    <CodeField
                        label="Kode 6 angka"
                        value={code}
                        onChange={setCode}
                        onFull={confirm}
                        error={error?.field('code') ?? error?.message}
                    />
                )}
                <Button
                    title="Lanjut"
                    loading={busy}
                    disabled={!code}
                    onPress={() => confirm(code)}
                />
                <SideBySide
                    items={[
                        {
                            title: useRecovery
                                ? 'Kode autentikator'
                                : 'Kode pemulihan',
                            onPress: () => {
                                setCode('');
                                setError(null);
                                setUseRecovery(!useRecovery);
                            },
                        },
                        { title: 'Batal', onPress: () => setStep('start') },
                    ]}
                />
            </SignInCard>
        );
    }

    if (step === 'code') {
        return (
            <SignInCard
                title="Periksa email Anda"
                detail={`Kode dikirim ke ${email}.`}
            >
                {notice ? (
                    <Notice tone="success" stay>
                        {notice}
                    </Notice>
                ) : null}
                <CodeField
                    label="Kode 6 angka"
                    value={code}
                    onChange={setCode}
                    onFull={verify}
                    error={
                        error?.field('code') ??
                        error?.field('email') ??
                        (error && !Object.keys(error.errors).length
                            ? error.message
                            : undefined)
                    }
                />
                <Button
                    title="Masuk"
                    loading={busy}
                    disabled={code.length < 6}
                    onPress={() => verify(code)}
                />
                <SideBySide
                    items={[
                        {
                            title: 'Kirim ulang',
                            onPress: () => void sendCode(),
                            disabled: busy,
                        },
                        {
                            title: 'Ganti email',
                            onPress: () => setStep('start'),
                        },
                    ]}
                />
            </SignInCard>
        );
    }

    return (
        <SignInCard title="Masuk" detail="Pilih kode dari email atau password.">
            {config.data?.googleSignIn ? (
                <GoogleButton
                    loading={google}
                    onPress={() => void withGoogle()}
                />
            ) : null}
            <Segmented
                options={[
                    { value: 'code' as const, label: 'Kode email' },
                    { value: 'password' as const, label: 'Password' },
                ]}
                value={method}
                onChange={setMethod}
            />
            <Field
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                error={error?.field('email')}
            />
            {method === 'password' ? (
                <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    autoComplete="password"
                    error={error?.field('password')}
                />
            ) : null}
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error">{error.message}</Notice>
            ) : null}

            {method === 'code' ? (
                <Button
                    title="Kirim kode masuk"
                    loading={busy}
                    onPress={() => void sendCode()}
                />
            ) : (
                <>
                    <Button
                        title="Masuk"
                        loading={busy}
                        onPress={() =>
                            void run(async () =>
                                finish(
                                    await api<LoginResult>('/auth/login', {
                                        method: 'POST',
                                        body: {
                                            email,
                                            password,
                                            device_name: deviceName,
                                        },
                                    }),
                                ),
                            )
                        }
                    />
                </>
            )}
            <SideBySide
                items={[
                    {
                        title: 'Lupa password',
                        onPress: () =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/forgot-password`,
                            ),
                    },
                    {
                        title: 'Buat akun baru',
                        onPress: () => router.replace('/daftar'),
                    },
                ]}
            />
        </SignInCard>
    );
}
