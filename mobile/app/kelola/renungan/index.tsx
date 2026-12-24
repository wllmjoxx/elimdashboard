import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    HeaderButton,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
    Segmented,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Tab = 'draft' | 'scheduled' | 'published';

type Row = {
    id: number;
    title: string;
    scriptureRef: string;
    publishDate: string;
    status: string;
    stateLabel: string;
    author: string | null;
    can: { update: boolean; publish: boolean; delete: boolean };
};

type Data = {
    tabs: { value: Tab; label: string; count: number }[];
    devotionals: { data: Row[] };
    canCreate: boolean;
};

/** Kelola › Renungan: drafts, scheduled and published devotionals. */
export default function DevotionalsAdmin() {
    const [tab, setTab] = useState<Tab>('draft');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const queryClient = useQueryClient();
    const list = useQuery({
        queryKey: ['kelola', 'renungan', tab],
        queryFn: () => kelola<Data>(`/renungan?tab=${tab}`),
    });

    const act = async (path: string, method: 'POST' | 'DELETE') => {
        setFailure(null);
        try {
            const saved = await kelola<Saved>(path, { method });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'renungan'],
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
            <Stack.Screen
                options={{
                    title: 'Renungan',
                    headerRight: list.data?.canCreate
                        ? () => (
                              <HeaderButton
                                  icon="add"
                                  label="Tulis renungan"
                                  onPress={() =>
                                      router.push('/kelola/renungan/baru')
                                  }
                              />
                          )
                        : undefined,
                }}
            />
            <Segmented
                options={(
                    list.data?.tabs ?? [
                        { value: 'draft', label: 'Draf', count: 0 },
                        { value: 'scheduled', label: 'Terjadwal', count: 0 },
                        { value: 'published', label: 'Terbit', count: 0 },
                    ]
                ).map((t) => ({
                    value: t.value,
                    label: `${t.label} ${t.count || ''}`.trim(),
                }))}
                value={tab}
                onChange={setTab}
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
            {list.data && list.data.devotionals.data.length === 0 ? (
                <Empty>Belum ada renungan di sini.</Empty>
            ) : null}
            {list.data?.devotionals.data.map((item) => (
                <Panel
                    key={item.id}
                    onPress={
                        item.can.update
                            ? () => router.push(`/kelola/renungan/${item.id}`)
                            : undefined
                    }
                >
                    <Pill
                        tone={
                            item.status === 'draft'
                                ? 'muted'
                                : tab === 'scheduled'
                                  ? 'sky'
                                  : 'success'
                        }
                    >
                        {item.stateLabel} · {item.publishDate}
                    </Pill>
                    <Heading size={18}>{item.title}</Heading>
                    <Body muted size={14}>
                        {item.scriptureRef}
                        {item.author ? ` · ${item.author}` : ''}
                    </Body>
                    {item.can.publish || item.can.delete ? (
                        <Actions>
                            {item.can.publish && item.status === 'draft' ? (
                                <Button
                                    size="sm"
                                    icon="paper-plane-outline"
                                    title="Terbitkan"
                                    onPress={() =>
                                        void act(
                                            `/renungan/${item.id}/terbitkan`,
                                            'POST',
                                        )
                                    }
                                />
                            ) : null}
                            {item.can.publish && item.status !== 'draft' ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    title="Jadikan draf"
                                    onPress={() =>
                                        void act(
                                            `/renungan/${item.id}/tarik`,
                                            'POST',
                                        )
                                    }
                                />
                            ) : null}
                            {item.can.delete ? (
                                <Button
                                    size="sm"
                                    variant="danger"
                                    icon="trash-outline"
                                    title="Hapus"
                                    onPress={() =>
                                        confirm(
                                            'Hapus renungan?',
                                            `"${item.title}" akan dihapus.`,
                                            'Hapus',
                                            () =>
                                                void act(
                                                    `/renungan/${item.id}`,
                                                    'DELETE',
                                                ),
                                        )
                                    }
                                />
                            ) : null}
                        </Actions>
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
