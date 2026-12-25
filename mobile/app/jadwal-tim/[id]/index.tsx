import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import {
    Button,
    Empty,
    ErrorState,
    Field,
    Loading,
    MenuItem,
    MenuList,
    MonthBar,
    Notice,
    Panel,
    Screen,
} from '@/components/ui';
import { DutyCard, PostList } from '@/components/duty-card';
import { api } from '@/lib/api';
import type { RosterView } from '@/lib/types';
import { space, usePalette } from '@/theme';

/** People still missing at a service. */
const shortBy = (event: RosterView['roster']['events'][number]) =>
    event.needs.reduce(
        (sum, need) => sum + Math.max(0, need.needed - need.people.length),
        0,
    );

/**
 * A team's month in the app: read it, and approve or send it back when it
 * waits for the Ketua or Koordinator. Building it is done on the web.
 */
export default function TeamRosterScreen() {
    const c = usePalette();
    const params = useLocalSearchParams<{ id: string; bulan?: string }>();
    const [month, setMonth] = useState(params.bulan ?? '');
    const [note, setNote] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['roster', params.id, month],
        queryFn: () =>
            api<RosterView>(
                `/pelayanan/tim/${params.id}/jadwal${month ? `?bulan=${month}` : ''}`,
            ),
        staleTime: 0,
    });
    const act = useMutation({
        mutationFn: (path: 'setujui' | 'kembalikan') =>
            api<{ message: string }>(
                `/pelayanan/tim/${params.id}/jadwal/${path}${month ? `?bulan=${month}` : ''}`,
                { method: 'POST', body: path === 'kembalikan' ? { note } : {} },
            ),
        onSuccess: (data) => {
            setMessage(data.message);
            setNote('');
            void queryClient.invalidateQueries({
                queryKey: ['roster', params.id],
            });
        },
    });

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!query.data)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const { team, roster } = query.data;

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: `Jadwal ${team.name}` }} />
            <MonthBar
                label={roster.label}
                onPrevious={() => setMonth(roster.previous)}
                onNext={() => setMonth(roster.next)}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {act.isError ? <ErrorState error={act.error} /> : null}
            {roster.events.length === 0 ? (
                <Empty icon="calendar-clear-outline">
                    Belum ada ibadah di bulan ini.
                </Empty>
            ) : null}
            {roster.events.map((event) => (
                <DutyCard
                    key={event.id}
                    folds
                    dateLabel={event.dateLabel}
                    title={event.name}
                    detail={`Mulai ${event.startsAt.replace(':', '.')} · tiba ${event.arriveBy.replace(':', '.')}`}
                    status={
                        shortBy(event)
                            ? `Kurang ${shortBy(event)} orang`
                            : undefined
                    }
                    statusTone="danger"
                >
                    {event.needs.length > 0 ? (
                        <PostList
                            posts={event.needs.map((need) => ({
                                key: need.positionId,
                                position: need.position,
                                names: need.people.map((person) =>
                                    person.status === 'assigned'
                                        ? (person.name ?? '-')
                                        : `${person.name} (${person.statusLabel})`,
                                ),
                                missing: Math.max(
                                    0,
                                    need.needed - need.people.length,
                                ),
                            }))}
                        />
                    ) : null}
                </DutyCard>
            ))}
            <MenuList
                title="Status"
                footer={
                    roster.rejectionNote
                        ? `Catatan: ${roster.rejectionNote}`
                        : undefined
                }
            >
                <MenuItem
                    icon={
                        roster.status === 'published'
                            ? 'checkmark-circle-outline'
                            : 'document-text-outline'
                    }
                    title="Jadwal bulan ini"
                    value={roster.statusLabel}
                />
                <MenuItem
                    icon="person-outline"
                    title="Ketua tim"
                    value={roster.approvals.leader?.name ?? 'Belum'}
                />
                <MenuItem
                    icon="people-outline"
                    title="Koordinator"
                    value={roster.approvals.coordinator?.name ?? 'Belum'}
                />
                {roster.can.approve ? (
                    <MenuItem
                        icon="checkmark"
                        title="Setujui jadwal"
                        value={act.isPending ? 'Menyimpan…' : undefined}
                        onPress={() => act.mutate('setujui')}
                    />
                ) : null}
            </MenuList>
            {roster.can.reject ? (
                <Panel>
                    <Field
                        label="Catatan perbaikan"
                        value={note}
                        onChangeText={setNote}
                        multiline
                    />
                    <Button
                        title="Kembalikan"
                        variant="outline"
                        disabled={!note.trim()}
                        onPress={() => act.mutate('kembalikan')}
                    />
                </Panel>
            ) : null}
            <MenuList>
                <MenuItem
                    icon="calendar-clear-outline"
                    title="Izin tim"
                    detail="Ajukan dan putuskan izin"
                    onPress={() => router.push(`/jadwal-tim/${params.id}/izin`)}
                />
            </MenuList>
        </Screen>
    );
}
