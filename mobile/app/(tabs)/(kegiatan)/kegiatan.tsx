import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';

import { EventCard } from '@/components/Cards';
import {
    type CalendarView,
    EventCalendar,
    rangeOf,
} from '@/components/event-calendar';
import { PageTop } from '@/components/top-bar';
import {
    Empty,
    ErrorState,
    Loading,
    Screen,
    SectionTitle,
    Segmented,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { ChurchEvent } from '@/lib/types';

interface Events {
    ongoing: ChurchEvent[];
    upcoming: ChurchEvent[];
    past: ChurchEvent[];
}

const GROUPS = [
    { key: 'ongoing', title: 'Sedang berlangsung' },
    { key: 'upcoming', title: 'Akan datang' },
    { key: 'past', title: 'Sudah lewat' },
] as const;

/** Events as a calendar (month, week, day) or as one list. */
export default function EventsScreen() {
    const [view, setView] = useState<CalendarView | 'list'>('month');
    const [date, setDate] = useState(() => new Date());
    const [from, to] = rangeOf(view === 'list' ? 'month' : view, date);
    const calendar = useQuery({
        queryKey: ['events', from, to],
        queryFn: () =>
            api<{ events: ChurchEvent[] }>(`/events?from=${from}&to=${to}`),
        enabled: view !== 'list',
        // The old days stay while the next ones load.
        placeholderData: keepPreviousData,
    });
    const list = useQuery({
        queryKey: ['events'],
        queryFn: () => api<Events>('/events'),
        enabled: view === 'list',
    });
    const query = view === 'list' ? list : calendar;
    const none =
        list.data && GROUPS.every((group) => list.data[group.key].length === 0);

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <PageTop title="Kegiatan" />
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
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {view !== 'list' && calendar.data ? (
                <EventCalendar
                    view={view}
                    date={date}
                    onDate={setDate}
                    events={calendar.data.events}
                    onOpen={(event) => router.push(`/kegiatan/${event.slug}`)}
                />
            ) : null}
            {view === 'list' && none ? (
                <Empty icon="calendar-clear-outline">
                    Belum ada kegiatan yang diumumkan.
                </Empty>
            ) : null}
            {view === 'list' && list.data
                ? GROUPS.flatMap((group) =>
                      list.data[group.key].length === 0
                          ? []
                          : [
                                <SectionTitle key={group.key}>
                                    {group.title}
                                </SectionTitle>,
                                ...list.data[group.key].map((item) => (
                                    <EventCard key={item.id} item={item} />
                                )),
                            ],
                  )
                : null}
        </Screen>
    );
}
