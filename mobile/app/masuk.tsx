import { router } from 'expo-router';
import * as Device from 'expo-device';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert } from 'react-native';

import {
    BackButton,
    Body,
    Button,
    Field,
    Heading,
    Label,
    Notice,
    Screen,
    Segmented,
} from '@/components/ui';
import { api, API_URL, ApiError } from '@/lib/api';
import { staffHome, useMode } from '@/lib/mode';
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
    const { mode, open, reset } = useMode();
    const [method, setMethod] = useState<Method>('code');
    const [step, setStep] = useState<Step>('start');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [challenge, setChallenge] = useState('');
    const [useRecovery, setUseRecovery] = useState(false);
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
                    : new ApiError('Terjadi kesalahan.', 0),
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

        // Staf mode opens the dashboard; Jemaat goes back where it was.
        if (mode === 'staf') {
            const home = staffHome(result.user);

            if (home) {
                router.replace(home);

                return;
            }

            Alert.alert(
                'Belum ada akses staf',
                'Akun ini belum punya akses staf, jadi aplikasi dibuka sebagai Jemaat.',
            );
            await open('jemaat');

            return;
        }

        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    };

    // Back from Masuk: the previous screen; in Staf mode without an
    // account there is none, so the Jemaat/Staf choice opens again.
    const leave = () => {
        if (router.canGoBack()) {
            router.back();
        } else if (mode === 'staf') {
            void reset();
        } else {
            router.replace('/');
        }
    };

    const sendCode = () =>
        run(async () => {
            const response = await api<{ message: string }>('/auth/otp', {
                method: 'POST',
                body: { email },
            });
            setNotice(response.message);
            setStep('code');
        });

    if (step === 'two-factor') {
        return (
            <Screen>
                <Label>Autentikasi dua langkah</Label>
                <Heading size={22}>
                    {useRecovery
                        ? 'Masukkan kode pemulihan'
                        : 'Masukkan kode dari aplikasi autentikator'}
                </Heading>
                <Field
                    label={useRecovery ? 'Kode pemulihan' : 'Kode 6 angka'}
                    value={code}
                    onChangeText={setCode}
                    keyboardType={useRecovery ? 'default' : 'number-pad'}
                    autoCapitalize="none"
                    error={
                        error?.field('code') ??
                        (error ? error.message : undefined)
                    }
                />
                <Button
                    title="Lanjut"
                    loading={busy}
                    onPress={() =>
                        void run(async () =>
                            finish(
                                await api<LoginResult>('/auth/two-factor', {
                                    method: 'POST',
                                    body: useRecovery
                                        ? { challenge, recovery_code: code }
                                        : { challenge, code },
                                }),
                            ),
                        )
                    }
                />
                <Button
                    title={
                        useRecovery
                            ? 'Pakai kode autentikator'
                            : 'Pakai kode pemulihan'
                    }
                    variant="outline"
                    onPress={() => setUseRecovery(!useRecovery)}
                />
                <BackButton onPress={() => setStep('start')} />
            </Screen>
        );
    }

    if (step === 'code') {
        return (
            <Screen>
                {notice ? <Notice tone="success">{notice}</Notice> : null}
                <Heading size={22}>Masukkan kode dari email</Heading>
                <Body muted>Kode dikirim ke {email}.</Body>
                <Field
                    label="Kode 6 angka"
                    value={code}
                    onChangeText={setCode}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    maxLength={7}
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
                    onPress={() =>
                        void run(async () =>
                            finish(
                                await api<LoginResult>('/auth/otp/verify', {
                                    method: 'POST',
                                    body: {
                                        email,
                                        code,
                                        device_name: deviceName,
                                    },
                                }),
                            ),
                        )
                    }
                />
                <Button
                    title="Kirim ulang kode"
                    variant="outline"
                    onPress={() => void sendCode()}
                    disabled={busy}
                />
                <Button
                    title="Ganti email"
                    variant="outline"
                    onPress={() => setStep('start')}
                />
                <BackButton onPress={() => setStep('start')} />
            </Screen>
        );
    }

    return (
        <Screen>
            <Label>Akun jemaat</Label>
            <Heading>Masuk</Heading>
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
                    <Button
                        title="Lupa password"
                        variant="outline"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/forgot-password`,
                            )
                        }
                    />
                </>
            )}
            <Button
                title="Belum punya akun? Daftar"
                variant="outline"
                onPress={() => router.replace('/daftar')}
            />
            <BackButton onPress={leave} />
        </Screen>
    );
}
