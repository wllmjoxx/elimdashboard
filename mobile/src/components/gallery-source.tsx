import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
    Actions,
    Body,
    Button,
    Field,
    Heading,
    Notice,
    Panel,
    Segmented,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

export type GallerySource = {
    mode: 'manual' | 'instagram' | 'both';
    connected: boolean;
    username: string | null;
    expiresOn: string | null;
};

/** Kelola › Galeri: show albums, Instagram posts or both on the website. */
export function GallerySourcePanel({ source }: { source: GallerySource }) {
    const queryClient = useQueryClient();
    const [mode, setMode] = useState(source.mode);
    const [token, setToken] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    const run = async (
        path: string,
        method: 'PUT' | 'DELETE',
        body?: object,
    ) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const saved = await kelola<Saved>(path, { method, body });
            setMessage(saved.message);
            setToken('');
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'galeri'],
            });
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Panel tone="iris">
            <Heading size={18}>Sumber galeri</Heading>
            <Body muted size={13}>
                Yang tampil di halaman Galeri website.
            </Body>
            <Segmented
                options={[
                    { value: 'manual', label: 'Album' },
                    { value: 'instagram', label: 'Instagram' },
                    { value: 'both', label: 'Keduanya' },
                ]}
                value={mode}
                onChange={setMode}
            />
            {source.connected ? (
                <Body size={13}>
                    Terhubung ke @{source.username}
                    {source.expiresOn
                        ? ` · token s.d. ${source.expiresOn}`
                        : ''}
                </Body>
            ) : null}
            {mode !== 'manual' ? (
                <Field
                    label={
                        source.connected
                            ? 'Token baru (opsional)'
                            : 'Access token Instagram'
                    }
                    value={token}
                    onChangeText={setToken}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                    error={error?.field('token')}
                />
            ) : null}
            {error?.field('source') ? (
                <Notice tone="error">{error.field('source')}</Notice>
            ) : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
            <Actions>
                <Button
                    size="sm"
                    title="Simpan"
                    loading={busy}
                    onPress={() =>
                        void run('/galeri/sumber', 'PUT', {
                            source: mode,
                            token: token || null,
                        })
                    }
                />
                {source.connected ? (
                    <Button
                        size="sm"
                        variant="danger"
                        title="Putuskan Instagram"
                        onPress={() =>
                            confirm(
                                'Putuskan Instagram?',
                                'Galeri balik pakai album.',
                                'Putuskan',
                                () => {
                                    setMode('manual');
                                    void run(
                                        '/galeri/sumber/instagram',
                                        'DELETE',
                                    );
                                },
                            )
                        }
                    />
                ) : null}
            </Actions>
        </Panel>
    );
}
