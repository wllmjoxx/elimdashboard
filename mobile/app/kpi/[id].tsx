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
    MenuList,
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
            <Panel>
                <Label>{data.label}</Label>
                <Heading size={22}>{data.team.name}</Heading>
                <Body muted size={15}>
                    Mulai {data.weights.base} poin. Rata-rata{' '}
                    {data.summary.average ?? '–'}.
                </Body>
            </Panel>
            <MenuList
                title="Anggota tim"
                inset={space.lg}
                footer="Hanya anggota aktif tim ini. Ketuk nama untuk melihat potongan poinnya."
            >
                {data.rows.map((row) => (
                    <Pressable
                        key={row.userId}
                        accessibilityRole="button"
                        accessibilityState={{ expanded: open === row.userId }}
                        onPress={() =>
                            setOpen(open === row.userId ? null : row.userId)
                        }
                        style={({ pressed }) => ({
                            paddingHorizontal: space.lg,
                            paddingVertical: space.md,
                            gap: space.xs,
                            backgroundColor: pressed ? c.pressed : c.card,
                        })}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: space.md,
                            }}
                        >
                            <View style={{ flex: 1, gap: 1 }}>
                                <Body>{row.name}</Body>
                                {row.email ? (
                                    <Body muted size={14}>
                                        {row.email}
                                    </Body>
                                ) : null}
                                <Body muted size={14}>
                                    {row.duties} tugas · telat {row.late} ·
                                    absen {row.absent} · izin {row.excused}
                                </Body>
                            </View>
                            <Heading
                                size={22}
                                color={row.attention ? c.flame : undefined}
                            >
                                {row.score}
                            </Heading>
                        </View>
                        {open === row.userId
                            ? row.deductions.map((d) => (
                                  <Body key={d.label} muted size={14}>
                                      −{d.points} {d.label}
                                  </Body>
                              ))
                            : null}
                    </Pressable>
                ))}
            </MenuList>
        </Screen>
    );
}
