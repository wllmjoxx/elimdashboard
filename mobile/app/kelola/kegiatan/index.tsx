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
    Segmented,
    TrashButton,
} from '@/components/ui';
import { type CalendarView, EventCalendar } from '@/components/event-calendar';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { radius, space, usePalette } from '@/theme';

type Row = {
    id: number;
    title: string;
    placeLabel: string | null;
    platform: string | null;
    startsAt: string;
    endsAt: string | null;
    dateLabel: string;
    timeLabel: string;
    state: 'ongoing' | 'upcoming' | 'past';
    stateLabel: string;
    imageUrl: string | null;
};

/** Kelola › Kegiatan. */
export default function EventsAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [view, setView] = useState<CalendarView | 'list'>('month');
    const [date, setDate] = useState(() => new Date());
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
            <Segmented
                options={[
                    { value: 'month', label: 'Bulan' },
                    { value: 'week', label: 'Minggu' },
                    { value: 'day', label: 'Hari' },
                    { value: 'list', label: 'Daftar' },
                ]}
                value={view}
                onChange={setView}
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
            {list.data && view !== 'list' ? (
                <EventCalendar
                    view={view}
                    date={date}
                    onDate={setDate}
                    events={list.data.events}
                    onOpen={(event) =>
                        router.push(`/kelola/kegiatan/${event.id}`)
                    }
                />
            ) : null}
            {view === 'list' && list.data?.events.length === 0 ? (
                <Empty icon="calendar-clear-outline">Belum ada kegiatan</Empty>
            ) : null}
            {view === 'list' && list.data && list.data.events.length > 0 ? (
                <MenuList>
                    {list.data.events.map((item) => (
                        <MenuItem
                            key={item.id}
                            thumb={item.imageUrl}
                            icon="calendar-outline"
                            eyebrow={item.stateLabel}
                            eyebrowColor={
                                item.state === 'ongoing'
                                    ? c.success
                                    : item.state === 'upcoming'
                                      ? c.flameStrong
                                      : c.muted
                            }
                            title={item.title}
                            detail={`${item.dateLabel} · ${item.timeLabel}${item.placeLabel ? ` · ${item.placeLabel}` : ''}`}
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
