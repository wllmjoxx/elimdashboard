import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/lib/alert';
import {
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Loading,
    Panel,
    Pill,
    Screen,
    Segmented,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { MySchedule } from '@/lib/types';
import { space } from '@/theme';

const tones: Record<string, 'success' | 'danger' | 'muted' | 'flame'> = {
    approved: 'success',
    accepted: 'success',
    rejected: 'danger',
    declined: 'danger',
    pending: 'flame',
};

/** Past and waiting izin and switch requests, out of the schedule itself. */
export default function ServiceHistoryScreen() {
    const queryClient = useQueryClient();
    const [tab, setTab] = useState<'izin' | 'switch'>('izin');
    const query = useQuery({
        queryKey: ['my-schedule'],
        queryFn: () => api<MySchedule>('/pelayanan/jadwal'),
    });
    const cancel = useMutation({
        mutationFn: (path: string) =>
            api<{ message: string }>(path, { method: 'POST' }),
        onSuccess: () =>
            void queryClient.invalidateQueries({ queryKey: ['my-schedule'] }),
    });
    const ask = (title: string, path: string) =>
        Alert.alert(
            title,
            'Permintaan yang dibatalkan tidak bisa dikembalikan.',
            [
                { text: 'Tidak', style: 'cancel' },
                {
                    text: 'Batalkan',
                    style: 'destructive',
                    onPress: () => cancel.mutate(path),
                },
            ],
        );
    const data = query.data;

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Segmented
                options={[
                    { value: 'izin' as const, label: 'Izin' },
                    { value: 'switch' as const, label: 'Switch Schedule' },
                ]}
                value={tab}
                onChange={setTab}
            />
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {cancel.isError ? <ErrorState error={cancel.error} /> : null}

            {data && tab === 'izin' && data.leaves.length === 0 ? (
                <Empty icon="calendar-clear-outline">
                    Belum pernah mengajukan izin.
                </Empty>
            ) : null}
            {tab === 'izin'
                ? data?.leaves.map((leave) => (
                      <Row
                          key={leave.id}
                          title={leave.range}
                          lines={[
                              leave.reason,
                              leave.isSudden
                                  ? 'Tercatat mendadak'
                                  : leave.isLate
                                    ? 'Tercatat terlambat'
                                    : null,
                          ]}
                          status={leave.status}
                          label={leave.statusLabel}
                          onCancel={
                              leave.status === 'pending'
                                  ? () =>
                                        ask(
                                            'Batalkan izin?',
                                            `/pelayanan/jadwal/izin/${leave.id}/batal`,
                                        )
                                  : undefined
                          }
                      />
                  ))
                : null}

            {data && tab === 'switch' && data.outgoing.length === 0 ? (
                <Empty icon="swap-horizontal">
                    Belum pernah mengirim Request Switch Schedule.
                </Empty>
            ) : null}
            {tab === 'switch'
                ? data?.outgoing.map((swap) => (
                      <Row
                          key={swap.id}
                          title={`Ke ${swap.to ?? '-'}`}
                          lines={[
                              swap.duty,
                              swap.exchange &&
                                  `Ditukar dengan ${swap.exchange}`,
                          ]}
                          status={swap.status}
                          label={swap.statusLabel}
                          onCancel={
                              swap.status === 'pending'
                                  ? () =>
                                        ask(
                                            'Batalkan permintaan?',
                                            `/pelayanan/jadwal/tukar/${swap.id}/batal`,
                                        )
                                  : undefined
                          }
                      />
                  ))
                : null}
        </Screen>
    );
}

function Row({
    title,
    lines,
    status,
    label,
    onCancel,
}: {
    title: string;
    lines: (string | null | undefined | false)[];
    status: string;
    label: string;
    onCancel?: () => void;
}) {
    return (
        <Panel style={{ gap: space.sm }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    gap: space.md,
                }}
            >
                <View style={{ flex: 1 }}>
                    <Heading size={17}>{title}</Heading>
                </View>
                <Pill tone={tones[status] ?? 'muted'}>{label}</Pill>
            </View>
            {lines.filter(Boolean).map((line) => (
                <Body key={String(line)} muted size={15}>
                    {line}
                </Body>
            ))}
            {onCancel ? (
                <View style={{ alignSelf: 'flex-start' }}>
                    <Button
                        title="Batalkan"
                        size="sm"
                        variant="outline"
                        onPress={onCancel}
                    />
                </View>
            ) : null}
        </Panel>
    );
}
