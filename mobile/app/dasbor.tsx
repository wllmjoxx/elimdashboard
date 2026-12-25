import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Empty,
    ErrorState,
    InfoRow,
    Loading,
    MenuItem,
    MenuList,
    MonthBar,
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

    const data = query.data;

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <MonthBar
                label={data.label}
                onPrevious={() => setMonth(data.previous)}
                onNext={() => setMonth(data.next)}
            />
            {data.teams.length === 0 ? (
                <Empty>Anda belum memegang tim dengan akses laporan KPI.</Empty>
            ) : null}
            {data.teams.map((team) => (
                <View key={team.id} style={{ gap: space.xl }}>
                    <MenuList
                        title={team.name}
                        inset={space.lg}
                        footer="Laporan KPI hanya bahan pertimbangan. Keputusan tetap di tangan pimpinan."
                    >
                        <MenuItem
                            title="Laporan KPI"
                            value={`Rata-rata ${team.summary.average ?? '–'}`}
                            onPress={() =>
                                router.push(
                                    `/kpi/${team.id}?bulan=${data.month}`,
                                )
                            }
                        />
                        <InfoRow
                            label="Perlu perhatian"
                            value={team.summary.attention}
                        />
                        <InfoRow
                            label="Izin menunggu"
                            value={team.pendingLeaves}
                        />
                        {team.attention.map((row) => (
                            <InfoRow
                                key={row.name ?? row.score}
                                label={row.name ?? '–'}
                                value={row.score}
                            />
                        ))}
                    </MenuList>
                    {team.swaps.length > 0 ? (
                        <MenuList title="Tukar jadwal terbaru" inset={space.lg}>
                            {team.swaps.slice(0, 5).map((swap) => (
                                <InfoRow
                                    key={swap.id}
                                    stacked
                                    label={swap.duty ?? 'Tugas'}
                                    value={`${swap.to} ganti ${swap.from}`}
                                />
                            ))}
                        </MenuList>
                    ) : null}
                </View>
            ))}
        </Screen>
    );
}
