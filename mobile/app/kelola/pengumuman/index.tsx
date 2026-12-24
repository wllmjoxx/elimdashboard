import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    HeaderButton,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Row = {
    id: number;
    title: string;
    excerpt: string;
    isPinned: boolean;
    state: 'Draf' | 'Terjadwal' | 'Berakhir' | 'Tayang';
    publishedLabel: string;
    expiresLabel: string | null;
};

const tones = {
    Tayang: 'success',
    Terjadwal: 'sky',
    Draf: 'muted',
    Berakhir: 'muted',
} as const;

/** Kelola › Pengumuman, pinned first. */
export default function AnnouncementsAdmin() {
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const list = useQuery({
        queryKey: ['kelola', 'pengumuman'],
        queryFn: () => kelola<{ announcements: Row[] }>('/pengumuman'),
    });

    const remove = async (id: number) => {
        try {
            const saved = await kelola<Saved>(`/pengumuman/${id}`, {
                method: 'DELETE',
            });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'pengumuman'],
            });
        } catch (error) {
            setFailure(errorText(error));
        }
    };

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen
                options={{
                    title: 'Pengumuman',
                    headerRight: () => (
                        <HeaderButton
                            icon="add"
                            label="Pengumuman baru"
                            onPress={() =>
                                router.push('/kelola/pengumuman/baru')
                            }
                        />
                    ),
                }}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.announcements.length === 0 ? (
                <Empty>Belum ada pengumuman.</Empty>
            ) : null}
            {list.data?.announcements.map((item) => (
                <Panel
                    key={item.id}
                    tone={item.isPinned ? 'flame' : 'plain'}
                    onPress={() => router.push(`/kelola/pengumuman/${item.id}`)}
                >
                    <Pill tone={tones[item.state]}>
                        {item.isPinned ? 'Disematkan · ' : ''}
                        {item.state}
                    </Pill>
                    <Heading size={18}>{item.title}</Heading>
                    <Body muted size={14}>
                        {item.publishedLabel}
                        {item.expiresLabel ? ` – ${item.expiresLabel}` : ''}
                    </Body>
                    <Actions>
                        <Button
                            size="sm"
                            variant="danger"
                            icon="trash-outline"
                            title="Hapus"
                            onPress={() =>
                                confirm(
                                    'Hapus pengumuman?',
                                    `"${item.title}" akan dihapus.`,
                                    'Hapus',
                                    () => void remove(item.id),
                                )
                            }
                        />
                    </Actions>
                </Panel>
            ))}
        </Screen>
    );
}
