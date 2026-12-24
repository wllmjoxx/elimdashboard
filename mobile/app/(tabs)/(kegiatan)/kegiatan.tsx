import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { EventCard } from '@/components/Cards';
import {
    MenuItem,
    MenuList,
    Empty,
    ErrorState,
    Heading,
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

    return (
        <Screen
            top
            refreshing={events.isRefetching}
            onRefresh={() => void events.refetch()}
        >
            <PageTop title="Kegiatan" />
            <MenuList>
                <MenuItem
                    icon="megaphone-outline"
                    title="Pengumuman"
                    detail="Kabar terbaru dari gereja"
                    last
                    onPress={() => router.push('/pengumuman')}
                />
            </MenuList>
            {events.isPending ? <Loading /> : null}
            {events.isError ? (
                <ErrorState
                    error={events.error}
                    onRetry={() => void events.refetch()}
                />
            ) : null}
            {data ? (
                <>
                    <Group title="Sedang berlangsung" items={data.ongoing} />
                    <Group
                        title="Akan datang"
                        items={data.upcoming}
                        empty="Belum ada kegiatan terjadwal."
                    />
                    <Group title="Sudah lewat" items={data.past} />
                </>
            ) : null}
        </Screen>
    );
}

function Group({
    title,
    items,
    empty,
}: {
    title: string;
    items: ChurchEvent[];
    empty?: string;
}) {
    if (items.length === 0 && !empty) return null;

    return (
        <View style={{ gap: space.sm }}>
            <Heading size={20}>{title}</Heading>
            {items.length === 0 ? (
                <Empty>{empty}</Empty>
            ) : (
                items.map((item) => <EventCard key={item.id} item={item} />)
            )}
        </View>
    );
}
