import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { FlatList, View } from 'react-native';

import {
    Backdrop,
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    PageTop,
    useTopInset,
} from '@/components/ui';
import { useTabBarInset } from '@/components/tab-inset';
import { api } from '@/lib/api';
import type { InboxItem, Paginated } from '@/lib/types';
import { space, usePalette } from '@/theme';

type Inbox = Paginated<InboxItem> & { unread: number };

/**
 * Every personal notification (also sent by email): added to a team, roles
 * to review, and later schedules, swaps, leave and attendance.
 */
export default function InboxScreen() {
    const inset = useTabBarInset();
    const top = useTopInset();
    const c = usePalette();
    const queryClient = useQueryClient();
    const list = useInfiniteQuery({
        queryKey: ['inbox'],
        queryFn: ({ pageParam }) =>
            api<Inbox>(`/notifications?page=${pageParam}`),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.currentPage < last.meta.lastPage
                ? last.meta.currentPage + 1
                : undefined,
        staleTime: 0,
    });
    const read = useMutation({
        mutationFn: (id?: string) =>
            api('/notifications/read', {
                method: 'POST',
                body: id ? { id } : {},
            }),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: ['inbox'] });
            void queryClient.invalidateQueries({ queryKey: ['inbox-badge'] });
        },
    });
    const items = list.data?.pages.flatMap((page) => page.data) ?? [];
    const unread = list.data?.pages[0]?.unread ?? 0;

    if (list.isPending) return <Loading />;

    return (
        <Backdrop>
            <FlatList
                contentInsetAdjustmentBehavior="never"
                data={items}
                keyExtractor={(item) => item.id}
                contentContainerStyle={{
                    padding: space.lg,
                    paddingTop: top + space.sm,
                    paddingBottom: space.lg + inset,
                    gap: space.md,
                }}
                scrollIndicatorInsets={{ bottom: inset }}
                style={{ backgroundColor: 'transparent' }}
                refreshing={list.isRefetching}
                onRefresh={() => void list.refetch()}
                onEndReached={() =>
                    list.hasNextPage && void list.fetchNextPage()
                }
                ListHeaderComponent={
                    <View style={{ gap: space.md }}>
                        <PageTop
                            title="Notifikasi"
                            subtitle="Pelayanan"
                            close
                        />
                        {list.isError ? (
                            <ErrorState
                                error={list.error}
                                onRetry={() => void list.refetch()}
                            />
                        ) : unread > 0 ? (
                            <Button
                                title={`Tandai ${unread} sudah dibaca`}
                                variant="outline"
                                onPress={() => read.mutate(undefined)}
                            />
                        ) : undefined}
                    </View>
                }
                ListEmptyComponent={<Empty>Belum ada notifikasi.</Empty>}
                renderItem={({ item }) => (
                    <Panel
                        tone={item.read ? 'plain' : 'flame'}
                        onPress={() => {
                            if (!item.read) read.mutate(item.id);
                            if (item.screen) router.push(item.screen as Href);
                        }}
                    >
                        <Label color={item.read ? c.muted : c.flame}>
                            {item.createdAt
                                ? new Date(item.createdAt).toLocaleString(
                                      'id-ID',
                                      {
                                          dateStyle: 'medium',
                                          timeStyle: 'short',
                                      },
                                  )
                                : ''}
                        </Label>
                        <Heading size={16}>{item.title}</Heading>
                        <Body muted>{item.body}</Body>
                    </Panel>
                )}
            />
        </Backdrop>
    );
}
