import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { fonts, space, usePalette } from '@/theme';

type Prayer = {
    id: number;
    fullName: string;
    age: number | null;
    phone: string | null;
    body: string;
    category: string;
    status: 'new' | 'prayed' | 'answered' | 'archived';
    statusLabel: string;
    isMember: boolean;
    prayedBy: string | null;
    can: { mark: boolean; delete: boolean };
};

type Data = {
    week: {
        start: string;
        label: string;
        previous: string;
        next: string;
        hasNext: boolean;
    };
    requests: Prayer[];
    statuses: { value: string; label: string; count: number }[];
};

const tone = {
    new: 'flame',
    prayed: 'sky',
    answered: 'success',
    archived: 'muted',
} as const;

/** Kelola › Doa: this week's prayer requests. */
export default function PrayerAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [week, setWeek] = useState<string | null>(null);
    const [status, setStatus] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const query = new URLSearchParams({
        ...(week ? { week } : {}),
        ...(status ? { status } : {}),
    }).toString();
    const list = useQuery({
        queryKey: ['kelola', 'doa', week, status],
        queryFn: () => kelola<Data>(`/doa${query ? `?${query}` : ''}`),
    });

    const send = async (
        path: string,
        method: 'POST' | 'DELETE',
        body?: unknown,
    ) => {
        setFailure(null);
        try {
            const saved = await kelola<Saved>(path, { method, body });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'doa'],
            });
        } catch (error) {
            setFailure(errorText(error));
        }
    };

    const w = list.data?.week;

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen options={{ title: 'Pokok doa' }} />
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                }}
            >
                <Button
                    size="sm"
                    variant="outline"
                    icon="chevron-back"
                    title=""
                    onPress={() => w && setWeek(w.previous)}
                />
                <Text
                    style={{
                        flex: 1,
                        textAlign: 'center',
                        fontFamily: fonts.uiBold,
                        fontSize: 14,
                        color: c.text,
                    }}
                >
                    {w?.label ?? 'Minggu ini'}
                </Text>
                <Button
                    size="sm"
                    variant="outline"
                    icon="chevron-forward"
                    title=""
                    disabled={!w?.hasNext}
                    onPress={() => w && setWeek(w.next)}
                />
            </View>
            <Chips
                options={[
                    { value: '', label: 'Semua' },
                    ...(list.data?.statuses ?? []).map((s) => ({
                        value: s.value,
                        label: `${s.label} · ${s.count}`,
                    })),
                ]}
                value={status}
                onChange={setStatus}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.requests.length === 0 ? (
                <Empty>Belum ada pokok doa minggu ini.</Empty>
            ) : null}

            {list.data?.requests.map((p) => (
                <Panel key={p.id} tone={p.status === 'new' ? 'flame' : 'plain'}>
                    <Actions>
                        <Pill tone={tone[p.status]}>{p.statusLabel}</Pill>
                        <Pill tone="iris">{p.category}</Pill>
                        {p.isMember ? <Pill tone="sky">Jemaat</Pill> : null}
                    </Actions>
                    <Heading size={16}>
                        {p.fullName}
                        {p.age ? `, ${p.age}` : ''}
                    </Heading>
                    <Body size={15}>{p.body}</Body>
                    {p.prayedBy ? (
                        <Body muted size={13}>
                            Didoakan {p.prayedBy}
                        </Body>
                    ) : null}
                    <Actions>
                        {p.can.mark && p.status === 'new' ? (
                            <Button
                                size="sm"
                                icon="heart"
                                title="Sudah didoakan"
                                onPress={() =>
                                    void send(`/doa/${p.id}/status`, 'POST', {
                                        status: 'prayed',
                                    })
                                }
                            />
                        ) : null}
                        {p.can.mark && p.status === 'prayed' ? (
                            <Button
                                size="sm"
                                icon="sparkles"
                                title="Terjawab"
                                onPress={() =>
                                    void send(`/doa/${p.id}/status`, 'POST', {
                                        status: 'answered',
                                    })
                                }
                            />
                        ) : null}
                        {p.can.mark && p.status !== 'archived' ? (
                            <Button
                                size="sm"
                                variant="outline"
                                title="Arsipkan"
                                onPress={() =>
                                    void send(`/doa/${p.id}/status`, 'POST', {
                                        status: 'archived',
                                    })
                                }
                            />
                        ) : null}
                        {p.can.delete ? (
                            <Button
                                size="sm"
                                variant="danger"
                                icon="trash-outline"
                                title="Hapus"
                                onPress={() =>
                                    confirm(
                                        'Hapus pokok doa?',
                                        'Tidak bisa dibatalkan.',
                                        'Hapus',
                                        () =>
                                            void send(`/doa/${p.id}`, 'DELETE'),
                                    )
                                }
                            />
                        ) : null}
                    </Actions>
                </Panel>
            ))}
        </Screen>
    );
}
