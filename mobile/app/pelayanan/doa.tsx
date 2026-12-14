import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import { space, usePalette } from '@/theme';

interface Week {
    week: {
        start: string;
        label: string;
        previous: string;
        next: string;
        isCurrent: boolean;
        hasNext: boolean;
    };
    statuses: { value: string; label: string; count: number }[];
    requests: {
        id: number;
        fullName: string;
        age: number | null;
        phone: string | null;
        body: string;
        category: string;
        status: string;
        statusLabel: string;
        isMember: boolean;
        prayedBy: string | null;
        canMark: boolean;
    }[];
}

/**
 * Tim Doa (PRD 4.6): this week's requests, marked prayed or answered. Every
 * view is written to the audit log on the server.
 */
export default function PrayerTeamScreen() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [week, setWeek] = useState<string | null>(null);
    const [status, setStatus] = useState<string>('');
    const query = useQuery({
        queryKey: ['staff-prayer', week, status],
        queryFn: () =>
            api<Week>(`/staff/prayer?week=${week ?? ''}&status=${status}`),
        staleTime: 0,
    });
    const mark = useMutation({
        mutationFn: ({ id, value }: { id: number; value: string }) =>
            api(`/staff/prayer/${id}/status`, {
                method: 'POST',
                body: { status: value },
            }),
        onSuccess: () =>
            void queryClient.invalidateQueries({ queryKey: ['staff-prayer'] }),
    });
    const data = query.data;

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            {data ? (
                <>
                    <Label>Minggu {data.week.isCurrent ? 'ini' : ''}</Label>
                    <Heading size={22}>{data.week.label}</Heading>
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="‹ Sebelumnya"
                                variant="outline"
                                onPress={() => setWeek(data.week.previous)}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Berikutnya ›"
                                variant="outline"
                                disabled={!data.week.hasNext}
                                onPress={() => setWeek(data.week.next)}
                            />
                        </View>
                    </View>
                    <Chips
                        options={[
                            { value: '', label: 'Semua' },
                            ...data.statuses.map((item) => ({
                                value: item.value,
                                label: `${item.label} (${item.count})`,
                            })),
                        ]}
                        value={status}
                        onChange={setStatus}
                    />
                </>
            ) : null}
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {mark.isError ? <ErrorState error={mark.error} /> : null}
            {data && data.requests.length === 0 ? (
                <Empty>Tidak ada pokok doa untuk filter ini.</Empty>
            ) : null}
            {data?.requests.map((item) => (
                <Panel key={item.id}>
                    <View
                        style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                        }}
                    >
                        <Label
                            color={
                                item.status === 'new'
                                    ? c.flame
                                    : item.status === 'answered'
                                      ? c.success
                                      : c.sky
                            }
                        >
                            {item.statusLabel}
                        </Label>
                        <Body muted size={12}>
                            {item.category}
                        </Body>
                    </View>
                    <Heading size={17}>
                        {item.fullName}
                        {item.age ? `, ${item.age} th` : ''}
                    </Heading>
                    <Body>{item.body}</Body>
                    {item.phone ? (
                        <Body muted size={13}>
                            <Body size={13}>{item.phone}</Body>
                        </Body>
                    ) : null}
                    {item.prayedBy ? (
                        <Body muted size={12}>
                            Didoakan oleh {item.prayedBy}
                        </Body>
                    ) : null}
                    {item.canMark ? (
                        <View style={{ flexDirection: 'row', gap: space.sm }}>
                            {item.status !== 'prayed' &&
                            item.status !== 'answered' ? (
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="Didoakan"
                                        onPress={() =>
                                            mark.mutate({
                                                id: item.id,
                                                value: 'prayed',
                                            })
                                        }
                                    />
                                </View>
                            ) : null}
                            {item.status !== 'answered' ? (
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="Terjawab"
                                        variant="outline"
                                        onPress={() =>
                                            mark.mutate({
                                                id: item.id,
                                                value: 'answered',
                                            })
                                        }
                                    />
                                </View>
                            ) : null}
                            {item.phone ? (
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="WA"
                                        variant="outline"
                                        onPress={() =>
                                            void Linking.openURL(
                                                `https://wa.me/${item.phone!.replace(/\D/g, '').replace(/^0/, '62')}`,
                                            )
                                        }
                                    />
                                </View>
                            ) : null}
                        </View>
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
