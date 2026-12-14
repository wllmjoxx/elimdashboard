import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Paginated } from '@/lib/types';
import { space } from '@/theme';

interface Pending {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    church: string | null;
    reviewNote: string | null;
    registeredAt: string;
    canReview: boolean;
}

type Action = 'approve' | 'reject' | 'request-info';

/**
 * Registrations waiting for Admin (PRD 4.4). Approving sends the member the
 * "Buat password" email, as on the web.
 */
export default function ApprovalsScreen() {
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['staff-members'],
        queryFn: () => api<Paginated<Pending>>('/staff/members'),
        staleTime: 0,
    });
    const [open, setOpen] = useState<{
        id: number;
        action: Exclude<Action, 'approve'>;
    } | null>(null);
    const [note, setNote] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const act = useMutation({
        mutationFn: ({ id, action }: { id: number; action: Action }) =>
            api<{ message: string }>(`/staff/members/${id}/${action}`, {
                method: 'POST',
                body: action === 'approve' ? {} : { note },
            }),
        onSuccess: (result) => {
            setMessage(result.message);
            setOpen(null);
            setNote('');
            void queryClient.invalidateQueries({ queryKey: ['staff-members'] });
        },
    });

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            {message ? <Notice tone="success">{message}</Notice> : null}
            {act.isError ? <ErrorState error={act.error} /> : null}
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {query.data && query.data.data.length === 0 ? (
                <Empty>Tidak ada pendaftaran yang menunggu.</Empty>
            ) : null}
            {query.data?.data.map((member) => (
                <Panel key={member.id}>
                    <Label>
                        {new Date(member.registeredAt).toLocaleDateString(
                            'id-ID',
                            { day: 'numeric', month: 'long', year: 'numeric' },
                        )}
                    </Label>
                    <Heading size={18}>{member.name}</Heading>
                    <Body muted>
                        {member.email}
                        {member.phone ? ` · ${member.phone}` : ''}
                        {member.church ? ` · ${member.church}` : ''}
                    </Body>
                    {member.reviewNote ? (
                        <Notice>Catatan terakhir: {member.reviewNote}</Notice>
                    ) : null}
                    {member.canReview ? (
                        open?.id === member.id ? (
                            <View style={{ gap: space.sm }}>
                                <Field
                                    label={
                                        open.action === 'reject'
                                            ? 'Alasan penolakan'
                                            : 'Data yang perlu dilengkapi'
                                    }
                                    value={note}
                                    onChangeText={setNote}
                                    multiline
                                />
                                <Button
                                    title={
                                        open.action === 'reject'
                                            ? 'Tolak pendaftaran'
                                            : 'Kirim permintaan'
                                    }
                                    variant={
                                        open.action === 'reject'
                                            ? 'danger'
                                            : 'primary'
                                    }
                                    loading={act.isPending}
                                    onPress={() =>
                                        act.mutate({
                                            id: member.id,
                                            action: open.action,
                                        })
                                    }
                                />
                                <Button
                                    title="Batal"
                                    variant="outline"
                                    onPress={() => setOpen(null)}
                                />
                            </View>
                        ) : (
                            <View
                                style={{ flexDirection: 'row', gap: space.sm }}
                            >
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="Setujui"
                                        loading={act.isPending}
                                        onPress={() =>
                                            act.mutate({
                                                id: member.id,
                                                action: 'approve',
                                            })
                                        }
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="Minta data"
                                        variant="outline"
                                        onPress={() =>
                                            setOpen({
                                                id: member.id,
                                                action: 'request-info',
                                            })
                                        }
                                    />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Button
                                        title="Tolak"
                                        variant="outline"
                                        onPress={() =>
                                            setOpen({
                                                id: member.id,
                                                action: 'reject',
                                            })
                                        }
                                    />
                                </View>
                            </View>
                        )
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
