import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
    Body,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { TeamKpiData } from '@/lib/types';
import { space, usePalette } from '@/theme';

/** A team's KPI report: tap a name to see where points went. */
export default function TeamKpiScreen() {
    const c = usePalette();
    const { id, bulan } = useLocalSearchParams<{
        id: string;
        bulan?: string;
    }>();
    const [open, setOpen] = useState<number | null>(null);
    const query = useQuery({
        queryKey: ['team-kpi', id, bulan],
        queryFn: () =>
            api<TeamKpiData>(
                `/pelayanan/tim/${id}/kpi${bulan ? `?bulan=${bulan}` : ''}`,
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
            <Label>{data.label}</Label>
            <Heading>{data.team.name}</Heading>
            <Body muted>
                Mulai {data.weights.base} poin. Rata-rata{' '}
                {data.summary.average ?? '–'}.
            </Body>
            {data.rows.map((row) => (
                <Panel key={row.userId}>
                    <Pressable
                        onPress={() =>
                            setOpen(open === row.userId ? null : row.userId)
                        }
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                                gap: space.sm,
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                <Body>{row.name}</Body>
                                <Body muted size={13}>
                                    {row.duties} tugas · telat {row.late} ·
                                    absen {row.absent} · izin {row.excused}
                                </Body>
                            </View>
                            <Heading
                                size={24}
                                color={row.attention ? c.flame : undefined}
                            >
                                {row.score}
                            </Heading>
                        </View>
                    </Pressable>
                    {open === row.userId
                        ? row.deductions.map((d) => (
                              <Body key={d.label} muted size={13}>
                                  −{d.points} {d.label}
                              </Body>
                          ))
                        : null}
                </Panel>
            ))}
        </Screen>
    );
}
