import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { LeaderDashboardData } from '@/lib/types';
import { space, usePalette } from '@/theme';

/** Leaders' dashboard: KPI per team, who needs attention, swaps, izin. */
export default function LeaderDashboardScreen() {
    const c = usePalette();
    const [month, setMonth] = useState('');
    const query = useQuery({
        queryKey: ['leader-dashboard', month],
        queryFn: () =>
            api<LeaderDashboardData>(
                `/pelayanan/dasbor${month ? `?bulan=${month}` : ''}`,
            ),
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

    const data = query.data;

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <View style={{ flexDirection: 'row', gap: space.sm }}>
                <View style={{ flex: 1 }}>
                    <Button
                        title="‹"
                        variant="outline"
                        onPress={() => setMonth(data.previous)}
                    />
                </View>
                <View style={{ flex: 3, justifyContent: 'center' }}>
                    <Heading size={18}>{data.label}</Heading>
                </View>
                <View style={{ flex: 1 }}>
                    <Button
                        title="›"
                        variant="outline"
                        onPress={() => setMonth(data.next)}
                    />
                </View>
            </View>
            <Body muted>
                Laporan KPI hanya bahan pertimbangan. Keputusan tetap di tangan
                pimpinan.
            </Body>
            {data.teams.length === 0 ? (
                <Empty>Anda belum memegang tim dengan akses laporan KPI.</Empty>
            ) : null}
            {data.teams.map((team) => (
                <Panel
                    key={team.id}
                    onPress={() =>
                        router.push(`/kpi/${team.id}?bulan=${data.month}`)
                    }
                >
                    <Heading size={20}>{team.name}</Heading>
                    <Body>
                        Rata-rata {team.summary.average ?? '–'} · perlu
                        perhatian {team.summary.attention} · izin menunggu{' '}
                        {team.pendingLeaves}
                    </Body>
                    {team.attention.map((row) => (
                        <Body key={row.name} size={13}>
                            {row.score} · {row.name}
                        </Body>
                    ))}
                    {team.swaps.length > 0 ? (
                        <Label color={c.gold}>Tukar jadwal terbaru</Label>
                    ) : null}
                    {team.swaps.slice(0, 5).map((swap) => (
                        <Body key={swap.id} muted size={13}>
                            {swap.to} ganti {swap.from} · {swap.duty}
                        </Body>
                    ))}
                </Panel>
            ))}
        </Screen>
    );
}
