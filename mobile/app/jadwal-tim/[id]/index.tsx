import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Button,
    ErrorState,
    Field,
    InfoRow,
    Loading,
    MenuItem,
    MenuList,
    MonthBar,
    Notice,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { RosterView } from '@/lib/types';
import { space, usePalette } from '@/theme';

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

    if (query.isPending) return <Loading />;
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
                            ? 'checkmark-circle'
                            : 'document-text'
                    }
                    tone={roster.status === 'published' ? 'success' : 'gold'}
                    title="Jadwal bulan ini"
                    value={roster.statusLabel}
                />
                <MenuItem
                    icon="person"
                    tone="sky"
                    title="Ketua tim"
                    value={roster.approvals.leader?.name ?? 'Belum'}
                />
                <MenuItem
                    icon="people"
                    tone="iris"
                    title="Koordinator"
                    value={roster.approvals.coordinator?.name ?? 'Belum'}
                />
                {roster.can.approve ? (
                    <MenuItem
                        icon="checkmark"
                        tone="success"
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
                    icon="calendar-clear"
                    tone="flame"
                    title="Izin tim"
                    detail="Ajukan dan putuskan izin"
                    onPress={() => router.push(`/jadwal-tim/${params.id}/izin`)}
                />
            </MenuList>
            {roster.events.map((event) => (
                <MenuList
                    key={event.id}
                    title={event.dateLabel}
                    footer={`Harus tiba ${event.arriveBy}`}
                >
                    <MenuItem
                        icon="musical-notes"
                        tone="flame"
                        title={`${event.name} ${event.startsAt}`}
                    />
                    {event.needs.map((need) => (
                        <InfoRow
                            key={need.positionId}
                            label={need.position}
                            value={
                                (need.people
                                    .map(
                                        (p) =>
                                            p.name +
                                            (p.status !== 'assigned'
                                                ? ` (${p.statusLabel})`
                                                : ''),
                                    )
                                    .join(', ') || '–') +
                                (need.people.length < need.needed
                                    ? ` · kurang ${need.needed - need.people.length}`
                                    : '')
                            }
                        />
                    ))}
                </MenuList>
            ))}
        </Screen>
    );
}
