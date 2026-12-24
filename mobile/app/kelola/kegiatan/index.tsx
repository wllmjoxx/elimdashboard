import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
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
import { radius } from '@/theme';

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

const tones: Record<string, 'success' | 'flame' | 'muted'> = {
    ongoing: 'success',
    upcoming: 'flame',
};

/** Kelola › Kegiatan. */
export default function EventsAdmin() {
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
            {list.data?.events.map((item) => (
                <Panel
                    key={item.id}
                    onPress={() => router.push(`/kelola/kegiatan/${item.id}`)}
                >
                    {item.imageUrl ? (
                        <Image
                            source={item.imageUrl}
                            style={{
                                width: '100%',
                                aspectRatio: 16 / 9,
                                borderRadius: radius.field,
                            }}
                            contentFit="cover"
                        />
                    ) : null}
                    <Pill tone={tones[item.state] ?? 'muted'}>
                        {item.stateLabel}
                    </Pill>
                    <Heading size={18}>{item.title}</Heading>
                    <Body muted size={14}>
                        {item.dateLabel} · {item.timeLabel}
                        {item.location ? ` · ${item.location}` : ''}
                    </Body>
                    <Actions>
                        <Button
                            size="sm"
                            variant="danger"
                            icon="trash-outline"
                            title="Hapus"
                            onPress={() =>
                                confirm(
                                    'Hapus kegiatan?',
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
