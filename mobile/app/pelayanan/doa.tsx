import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    CardActions,
    Chips,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    MonthBar,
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
                    <MonthBar
                        label={data.week.label}
                        onPrevious={() => setWeek(data.week.previous)}
                        onNext={
                            data.week.hasNext
                                ? () => setWeek(data.week.next)
                                : undefined
                        }
                    />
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
                        scroll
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
                <Empty icon="heart-outline">Tidak ada pokok doa</Empty>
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
                                      : c.muted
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
                            {item.phone}
                        </Body>
                    ) : null}
                    {item.prayedBy ? (
                        <Body muted size={12}>
                            Didoakan oleh {item.prayedBy}
                        </Body>
                    ) : null}
                    {item.canMark ? (
                        <CardActions>
                            {item.status !== 'prayed' &&
                            item.status !== 'answered' ? (
                                <Button
                                    size="sm"
                                    icon="heart"
                                    title="Didoakan"
                                    onPress={() =>
                                        mark.mutate({
                                            id: item.id,
                                            value: 'prayed',
                                        })
                                    }
                                />
                            ) : null}
                            {item.status !== 'answered' ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon="sparkles"
                                    title="Terjawab"
                                    onPress={() =>
                                        mark.mutate({
                                            id: item.id,
                                            value: 'answered',
                                        })
                                    }
                                />
                            ) : null}
                            {item.phone ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon="logo-whatsapp"
                                    title="WA"
                                    onPress={() =>
                                        void Linking.openURL(
                                            `https://wa.me/${item.phone!.replace(/\D/g, '').replace(/^0/, '62')}`,
                                        )
                                    }
                                />
                            ) : null}
                        </CardActions>
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
