import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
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
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { radius, space, usePalette } from '@/theme';

type Row = {
    id: number;
    title: string;
    location: string | null;
    dateLabel: string;
    timeLabel: string;
    state: string;
    stateLabel: string;
    imageUrl: string | null;
};

/** Kelola › Kegiatan. */
export default function EventsAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const list = useQuery({
        queryKey: ['kelola', 'kegiatan'],
        queryFn: () => kelola<{ events: Row[] }>('/kegiatan'),
    });

    const remove = async (id: number) => {
        try {
            const saved = await kelola<Saved>(`/kegiatan/${id}`, {
                method: 'DELETE',
            });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'kegiatan'],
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
                    title: 'Kegiatan',
                    headerRight: () => (
                        <HeaderButton
                            icon="add"
                            label="Kegiatan baru"
                            onPress={() => router.push('/kelola/kegiatan/baru')}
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
            {list.data?.events.length === 0 ? (
                <Empty>Belum ada kegiatan.</Empty>
            ) : null}
            {list.data && list.data.events.length > 0 ? (
                <MenuList>
                    {list.data.events.map((item) => (
                        <MenuItem
                            key={item.id}
                            thumb={item.imageUrl}
                            icon="calendar"
                            eyebrow={item.stateLabel}
                            eyebrowColor={
                                item.state === 'ongoing'
                                    ? c.success
                                    : item.state === 'upcoming'
                                      ? c.flameStrong
                                      : c.muted
                            }
                            title={item.title}
                            detail={`${item.dateLabel} · ${item.timeLabel}${item.location ? ` · ${item.location}` : ''}`}
                            onPress={() =>
                                router.push(`/kelola/kegiatan/${item.id}`)
                            }
                            accessory={
                                <TrashButton
                                    label={`Hapus ${item.title}`}
                                    onPress={() =>
                                        confirm(
                                            'Hapus kegiatan?',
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
