import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';

import {
    Actions,
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Row = {
    id: number;
    title: string;
    body: string;
    categoryLabel: string;
    displayName: string | null;
    status: string;
    isFeatured: boolean;
    note: string | null;
    overdue: boolean;
};

type Data = {
    statuses: { value: string; label: string; count: number }[];
    testimonies: { data: Row[] };
    moderationHours: number;
};

/** Kelola › Kesaksian: review anonymous testimonies. */
export default function TestimoniesAdmin() {
    const queryClient = useQueryClient();
    const [status, setStatus] = useState('pending');
    const [noteFor, setNoteFor] = useState<{
        id: number;
        status: 'revision' | 'rejected';
    } | null>(null);
    const [note, setNote] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const list = useQuery({
        queryKey: ['kelola', 'kesaksian', status],
        queryFn: () => kelola<Data>(`/kesaksian?status=${status}`),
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
            setNoteFor(null);
            setNote('');
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'kesaksian'],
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
            <Stack.Screen options={{ title: 'Kesaksian' }} />
            <Chips
                options={(list.data?.statuses ?? []).map((s) => ({
                    value: s.value,
                    label: `${s.label} (${s.count})`,
                }))}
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
            {list.data?.testimonies.data.length === 0 ? (
                <Empty>Tidak ada kesaksian di sini.</Empty>
            ) : null}
            {list.data?.testimonies.data.map((item) => (
                <Panel key={item.id} tone={item.isFeatured ? 'iris' : 'plain'}>
                    <Actions>
                        <Pill tone="iris">{item.categoryLabel}</Pill>
                        {item.overdue && item.status === 'pending' ? (
                            <Pill tone="danger">
                                Lewat {list.data.moderationHours} jam
                            </Pill>
                        ) : null}
                        {item.isFeatured ? (
                            <Pill tone="flame">Disorot</Pill>
                        ) : null}
                    </Actions>
                    <Heading size={18}>{item.title}</Heading>
                    <Body size={15}>{item.body}</Body>
                    <Body muted size={13}>
                        — {item.displayName ?? 'Anonim'}
                    </Body>
                    {item.note ? <Label>Catatan: {item.note}</Label> : null}

                    {noteFor?.id === item.id ? (
                        <>
                            <Field
                                label={
                                    noteFor.status === 'revision'
                                        ? 'Yang perlu diperbaiki'
                                        : 'Alasan ditolak'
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
                                            `/kesaksian/${item.id}/moderasi`,
                                            'POST',
                                            { status: noteFor.status, note },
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
                    ) : (
                        <Actions>
                            {item.status !== 'approved' ? (
                                <Button
                                    size="sm"
                                    icon="checkmark"
                                    title="Setujui"
                                    onPress={() =>
                                        void send(
                                            `/kesaksian/${item.id}/moderasi`,
                                            'POST',
                                            { status: 'approved' },
                                        )
                                    }
                                />
                            ) : (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon={
                                        item.isFeatured
                                            ? 'star'
                                            : 'star-outline'
                                    }
                                    title={
                                        item.isFeatured
                                            ? 'Batal sorot'
                                            : 'Sorot di Beranda'
                                    }
                                    onPress={() =>
                                        void send(
                                            `/kesaksian/${item.id}/sorot`,
                                            'POST',
                                            { featured: !item.isFeatured },
                                        )
                                    }
                                />
                            )}
                            {item.status === 'pending' ? (
                                <>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        title="Perlu revisi"
                                        onPress={() =>
                                            setNoteFor({
                                                id: item.id,
                                                status: 'revision',
                                            })
                                        }
                                    />
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        title="Tolak"
                                        onPress={() =>
                                            setNoteFor({
                                                id: item.id,
                                                status: 'rejected',
                                            })
                                        }
                                    />
                                </>
                            ) : null}
                            <Button
                                size="sm"
                                variant="danger"
                                icon="trash-outline"
                                title="Hapus"
                                onPress={() =>
                                    confirm(
                                        'Hapus kesaksian?',
                                        'Kesaksian ini akan dihapus permanen.',
                                        'Hapus',
                                        () =>
                                            void send(
                                                `/kesaksian/${item.id}`,
                                                'DELETE',
                                            ),
                                    )
                                }
                            />
                        </Actions>
                    )}
                </Panel>
            ))}
        </Screen>
    );
}
