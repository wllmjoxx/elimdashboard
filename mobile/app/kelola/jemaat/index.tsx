import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Actions,
    Avatar,
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Field,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { space } from '@/theme';

type Row = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    reviewNote: string | null;
    deletionRequested: boolean;
    registeredAt: string;
    can: { review: boolean; deactivate: boolean };
};

type Data = {
    status: string;
    statuses: { value: string; label: string; count: number }[];
    members: { data: Row[] };
};

const short: Record<string, string> = {
    pending: 'Menunggu',
    active: 'Aktif',
    rejected: 'Ditolak',
    inactive: 'Nonaktif',
};

/** Kelola › Jemaat: new sign-ups and everyone else. */
export default function MembersAdmin() {
    const queryClient = useQueryClient();
    const [status, setStatus] = useState('pending');
    const [noteFor, setNoteFor] = useState<{
        id: number;
        action: 'tolak' | 'minta-data';
    } | null>(null);
    const [note, setNote] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const list = useQuery({
        queryKey: ['kelola', 'jemaat', status],
        queryFn: () => kelola<Data>(`/jemaat?status=${status}`),
    });

    const send = async (path: string, body?: unknown) => {
        setFailure(null);
        try {
            const saved = await kelola<Saved>(path, { method: 'POST', body });
            setMessage(saved.message);
            setNoteFor(null);
            setNote('');
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jemaat'],
            });
        } catch (error) {
            setFailure(errorText(error));
        }
    };

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen options={{ title: 'Pengguna' }} />
            <Chips
                options={(list.data?.statuses ?? []).map((s) => ({
                    value: s.value,
                    label: `${short[s.value] ?? s.label} · ${s.count}`,
                }))}
                value={status}
                onChange={setStatus}
                scroll
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.members.data.length === 0 ? (
                <Empty icon="people-outline">Belum ada akun</Empty>
            ) : null}

            {list.data?.members.data.map((m) => (
                <Panel
                    key={m.id}
                    onPress={() => router.push(`/kelola/jemaat/${m.id}`)}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.md,
                        }}
                    >
                        <Avatar
                            name={m.name}
                            tone={status === 'pending' ? 'gold' : 'sky'}
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                            <Heading size={16}>{m.name}</Heading>
                            <Body muted size={13}>
                                {m.phone ?? m.email}
                            </Body>
                        </View>
                        {m.deletionRequested ? (
                            <Pill tone="danger">Minta hapus</Pill>
                        ) : null}
                    </View>
                    {m.reviewNote ? (
                        <Body muted size={13}>
                            Catatan: {m.reviewNote}
                        </Body>
                    ) : null}

                    {noteFor?.id === m.id ? (
                        <>
                            <Field
                                label={
                                    noteFor.action === 'tolak'
                                        ? 'Alasan'
                                        : 'Data apa yang kurang?'
                                }
                                multiline
                                value={note}
                                onChangeText={setNote}
                            />
                            <Actions>
                                <Button
                                    size="sm"
                                    title="Kirim"
                                    onPress={() =>
                                        void send(
                                            `/jemaat/${m.id}/${noteFor.action}`,
                                            { note },
                                        )
                                    }
                                />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    title="Batal"
                                    onPress={() => setNoteFor(null)}
                                />
                            </Actions>
                        </>
                    ) : m.can.review && status === 'pending' ? (
                        <Actions>
                            <Button
                                size="sm"
                                icon="checkmark"
                                title="Terima"
                                onPress={() =>
                                    void send(`/jemaat/${m.id}/setujui`)
                                }
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                title="Minta data"
                                onPress={() =>
                                    setNoteFor({
                                        id: m.id,
                                        action: 'minta-data',
                                    })
                                }
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                title="Tolak"
                                onPress={() =>
                                    setNoteFor({ id: m.id, action: 'tolak' })
                                }
                            />
                        </Actions>
                    ) : m.can.deactivate &&
                      (status === 'active' || status === 'inactive') ? (
                        <Actions>
                            {status === 'active' ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    title="Nonaktifkan"
                                    onPress={() =>
                                        confirm(
                                            'Nonaktifkan?',
                                            `${m.name} tidak bisa masuk lagi.`,
                                            'Nonaktifkan',
                                            () =>
                                                void send(
                                                    `/jemaat/${m.id}/status`,
                                                    { status: 'inactive' },
                                                ),
                                        )
                                    }
                                />
                            ) : (
                                <Button
                                    size="sm"
                                    title="Aktifkan lagi"
                                    onPress={() =>
                                        void send(`/jemaat/${m.id}/status`, {
                                            status: 'active',
                                        })
                                    }
                                />
                            )}
                        </Actions>
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
