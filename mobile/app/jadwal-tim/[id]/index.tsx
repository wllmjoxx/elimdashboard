import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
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
            <View
                style={{
                    flexDirection: 'row',
                    gap: space.sm,
                    alignItems: 'center',
                }}
            >
                <View style={{ flex: 1 }}>
                    <Button
                        title="‹"
                        variant="outline"
                        onPress={() => setMonth(roster.previous)}
                    />
                </View>
                <View style={{ flex: 3, alignItems: 'center' }}>
                    <Heading size={20}>{roster.label}</Heading>
                </View>
                <View style={{ flex: 1 }}>
                    <Button
                        title="›"
                        variant="outline"
                        onPress={() => setMonth(roster.next)}
                    />
                </View>
            </View>
            {message ? <Notice tone="success">{message}</Notice> : null}
            {act.isError ? <ErrorState error={act.error} /> : null}
            <Panel>
                <Label
                    color={roster.status === 'published' ? c.success : c.gold}
                >
                    {roster.statusLabel}
                </Label>
                <Body muted>
                    Ketua:{' '}
                    {roster.approvals.leader
                        ? `✓ ${roster.approvals.leader.name}`
                        : 'belum'}{' '}
                    · Koordinator:{' '}
                    {roster.approvals.coordinator
                        ? `✓ ${roster.approvals.coordinator.name}`
                        : 'belum'}
                </Body>
                {roster.rejectionNote ? (
                    <Notice tone="error">{roster.rejectionNote}</Notice>
                ) : null}
                {roster.can.approve ? (
                    <Button
                        title="Setujui jadwal"
                        loading={act.isPending}
                        onPress={() => act.mutate('setujui')}
                    />
                ) : null}
                {roster.can.reject ? (
                    <>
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
                    </>
                ) : null}
            </Panel>
            <Button
                title="Izin tim"
                variant="outline"
                onPress={() => router.push(`/jadwal-tim/${params.id}/izin`)}
            />
            {roster.events.map((event) => (
                <Panel key={event.id}>
                    <Label color={c.gold}>{event.dateLabel}</Label>
                    <Heading size={17}>
                        {event.name} {event.startsAt}
                    </Heading>
                    <Body muted size={13}>
                        Harus tiba {event.arriveBy}
                    </Body>
                    {event.needs.map((need) => (
                        <Body key={need.positionId} size={14}>
                            {need.position}:{' '}
                            {need.people
                                .map(
                                    (p) =>
                                        p.name +
                                        (p.status !== 'assigned'
                                            ? ` (${p.statusLabel})`
                                            : ''),
                                )
                                .join(', ') || '-'}
                            {need.people.length < need.needed
                                ? ` · kurang ${need.needed - need.people.length}`
                                : ''}
                        </Body>
                    ))}
                </Panel>
            ))}
        </Screen>
    );
}
