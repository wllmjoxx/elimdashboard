import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Empty,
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
import type { LeaveRow } from '@/lib/types';
import { space, usePalette } from '@/theme';

/**
 * Izin of a team, for Ketua / Koordinator / Pengurus with the right.
 */
export default function TeamLeavesScreen() {
    const c = usePalette();
    const { id } = useLocalSearchParams<{ id: string }>();
    const queryClient = useQueryClient();
    const [notes, setNotes] = useState<Record<number, string>>({});
    const [message, setMessage] = useState<string | null>(null);
    const query = useQuery({
        queryKey: ['team-leaves', id],
        queryFn: () =>
            api<{ pending: LeaveRow[]; decided: LeaveRow[] }>(
                `/pelayanan/tim/${id}/izin`,
            ),
        staleTime: 0,
    });
    const decide = useMutation({
        mutationFn: ({
            leave,
            decision,
        }: {
            leave: LeaveRow;
            decision: 'approve' | 'reject';
        }) =>
            api<{ message: string }>(
                `/pelayanan/tim/${id}/izin/${leave.id}/putuskan`,
                {
                    method: 'POST',
                    body: { decision, note: notes[leave.id] ?? '' },
                },
            ),
        onSuccess: (data) => {
            setMessage(data.message);
            void queryClient.invalidateQueries({
                queryKey: ['team-leaves', id],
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

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            {message ? <Notice tone="success">{message}</Notice> : null}
            {decide.isError ? <ErrorState error={decide.error} /> : null}
            <Label>Menunggu</Label>
            {query.data.pending.length === 0 ? (
                <Empty>Tidak ada izin yang menunggu.</Empty>
            ) : null}
            {query.data.pending.map((leave) => (
                <Panel key={leave.id}>
                    <Label
                        color={
                            leave.isSudden
                                ? c.cross
                                : leave.isLate
                                  ? c.gold
                                  : c.muted
                        }
                    >
                        {leave.isSudden
                            ? 'Mendadak'
                            : leave.isLate
                              ? 'Terlambat'
                              : 'Tepat waktu'}
                    </Label>
                    <Heading size={17}>{leave.name}</Heading>
                    <Body muted>{leave.range}</Body>
                    <Body>{leave.reason}</Body>
                    <Field
                        label="Catatan (wajib jika menolak)"
                        value={notes[leave.id] ?? ''}
                        onChangeText={(t) =>
                            setNotes({ ...notes, [leave.id]: t })
                        }
                    />
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Setujui"
                                onPress={() =>
                                    decide.mutate({
                                        leave,
                                        decision: 'approve',
                                    })
                                }
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Tolak"
                                variant="outline"
                                disabled={!notes[leave.id]?.trim()}
                                onPress={() =>
                                    decide.mutate({ leave, decision: 'reject' })
                                }
                            />
                        </View>
                    </View>
                </Panel>
            ))}
            <Label>Sudah diputuskan</Label>
            {query.data.decided.map((leave) => (
                <Body key={leave.id} size={14}>
                    {leave.name} · {leave.range} · {leave.statusLabel}
                </Body>
            ))}
        </Screen>
    );
}
