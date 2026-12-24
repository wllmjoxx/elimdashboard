import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EventCard } from '@/components/Cards';
import {
    MenuItem,
    Segmented,
    MenuList,
    Empty,
    ErrorState,
    Loading,
    Screen,
    PageTop,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { ChurchEvent } from '@/lib/types';
import { space } from '@/theme';

interface Events {
    ongoing: ChurchEvent[];
    upcoming: ChurchEvent[];
    past: ChurchEvent[];
}

export default function EventsScreen() {
    const events = useQuery({
        queryKey: ['events'],
        queryFn: () => api<Events>('/events'),
    });
    const data = events.data;
    const [picked, setPicked] = useState<Period | null>(null);
    // Opens on what is happening now, else what comes next.
    const period: Period =
        picked ?? (data && data.ongoing.length === 0 ? 'upcoming' : 'ongoing');

    return (
        <Screen
            top
            refreshing={events.isRefetching}
            onRefresh={() => void events.refetch()}
        >
            <PageTop title="Kegiatan" />
            <Segmented
                options={PERIODS.map(({ value, label }) => ({ value, label }))}
                value={period}
                onChange={setPicked}
            />
            {events.isPending ? <Loading /> : null}
            {events.isError ? (
                <ErrorState
                    error={events.error}
                    onRetry={() => void events.refetch()}
                />
            ) : null}
            {data ? (
                <Group
                    items={data[period]}
                    empty={PERIODS.find((p) => p.value === period)?.empty}
                />
            ) : null}
            <MenuList>
                <MenuItem
                    icon="megaphone-outline"
                    title="Pengumuman"
                    detail="Kabar terbaru dari gereja"
                    last
                    onPress={() => router.push('/pengumuman')}
                />
            </MenuList>
        </Screen>
    );
}

type Period = 'ongoing' | 'upcoming' | 'past';

const PERIODS: { value: Period; label: string; empty: string }[] = [
    {
        value: 'ongoing',
        label: 'Berlangsung',
        empty: 'Tidak ada kegiatan yang sedang berlangsung.',
    },
    {
        value: 'upcoming',
        label: 'Akan datang',
        empty: 'Belum ada kegiatan terjadwal.',
    },
    {
        value: 'past',
        label: 'Sudah lewat',
        empty: 'Belum ada kegiatan yang lewat.',
    },
];

function Group({ items, empty }: { items: ChurchEvent[]; empty?: string }) {
    return (
        <View style={{ gap: space.sm }}>
            {items.length === 0 ? (
                <Empty>{empty}</Empty>
            ) : (
                items.map((item) => <EventCard key={item.id} item={item} />)
            )}
        </View>
    );
}
