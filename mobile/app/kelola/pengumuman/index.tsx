import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import {
    Empty,
    ErrorState,
    HeaderButton,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
    TrashButton,
} from '@/components/ui';
import { space, usePalette } from '@/theme';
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

/** Kelola › Pengumuman, pinned first. */
export default function AnnouncementsAdmin() {
    const c = usePalette();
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
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.announcements.length === 0 ? (
                <Empty icon="megaphone-outline">Belum ada pengumuman</Empty>
            ) : null}
            {list.data && list.data.announcements.length > 0 ? (
                <MenuList inset={space.lg}>
                    {list.data.announcements.map((item) => (
                        <MenuItem
                            key={item.id}
                            eyebrow={`${item.isPinned ? 'Disematkan · ' : ''}${item.state}`}
                            eyebrowColor={
                                item.isPinned ? c.flameStrong : c.muted
                            }
                            title={item.title}
                            detail={`${item.publishedLabel}${item.expiresLabel ? ` – ${item.expiresLabel}` : ''}`}
                            onPress={() =>
                                router.push(`/kelola/pengumuman/${item.id}`)
                            }
                            accessory={
                                <TrashButton
                                    label={`Hapus ${item.title}`}
                                    onPress={() =>
                                        confirm(
                                            'Hapus pengumuman?',
                                            `"${item.title}" akan dihapus.`,
                                            'Hapus',
                                            () => void remove(item.id),
                                        )
                                    }
                                />
                            }
                        />
                    ))}
                </MenuList>
            ) : null}
        </Screen>
    );
}
