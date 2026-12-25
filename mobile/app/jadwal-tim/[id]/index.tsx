import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
    Body,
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
import { DutyCard } from '@/components/duty-card';
import { api } from '@/lib/api';
import type { RosterView } from '@/lib/types';
import { sf, space, usePalette } from '@/theme';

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
                    dateLabel={event.dateLabel}
                    title={event.name}
                    detail={`Mulai ${event.startsAt.replace(':', '.')} · harus tiba ${event.arriveBy.replace(':', '.')}`}
                >
                    {event.needs.length > 0 ? (
                        <View style={{ gap: space.md }}>
                            {event.needs.map((need) => (
                                <View
                                    key={need.positionId}
                                    style={{
                                        flexDirection: 'row',
                                        gap: space.md,
                                    }}
                                >
                                    <View style={{ width: 118 }}>
                                        <Body muted size={15}>
                                            {need.position}
                                        </Body>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        {need.people.map((person) => (
                                            <Body
                                                key={person.assignmentId}
                                                size={15}
                                            >
                                                {person.name}
                                                {person.status !== 'assigned'
                                                    ? ` (${person.statusLabel})`
                                                    : ''}
                                            </Body>
                                        ))}
                                        {need.people.length < need.needed ? (
                                            <Text
                                                style={{
                                                    ...sf.ui,
                                                    fontSize: 15,
                                                    lineHeight: 22,
                                                    color: c.cross,
                                                }}
                                            >
                                                {`Kurang ${need.needed - need.people.length} orang`}
                                            </Text>
                                        ) : null}
                                    </View>
                                </View>
                            ))}
                        </View>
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
