import Ionicons from '@expo/vector-icons/Ionicons';
import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { type Href, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { InboxItem, Paginated } from '@/lib/types';
import { sf, space, usePalette } from '@/theme';

import { Sheet } from './sheet';
import { Button, Empty, ErrorState, Loading } from './ui';

type Inbox = Paginated<InboxItem> & { unread: number };

/** Unread count for the bell, checked every 30 seconds. */
export function useInbox() {
    const { user } = useSession();

    return useQuery({
        queryKey: ['inbox-badge', user?.id],
        queryFn: () => api<Inbox>('/notifications?page=1'),
        enabled: !!user,
        refetchInterval: 30_000,
        staleTime: 10_000,
    });
}

const when = (value: string) =>
    new Date(value).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    });

/** Every personal notification, opened from the bell on any page. */
export function InboxSheet({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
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
        enabled: open,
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

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Notifikasi"
            detail={unread > 0 ? `${unread} belum dibaca` : undefined}
            footer={
                unread > 0 ? (
                    <Button
                        title="Tandai semua sudah dibaca"
                        variant="outline"
                        loading={read.isPending}
                        onPress={() => read.mutate(undefined)}
                    />
                ) : undefined
            }
        >
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data && items.length === 0 ? (
                <Empty icon="notifications-outline">
                    Belum ada notifikasi.
                </Empty>
            ) : null}
            {items.length > 0 ? (
                <View
                    style={{
                        borderRadius: 22,
                        overflow: 'hidden',
                        backgroundColor: c.card,
                    }}
                >
                    {items.map((item, index) => (
                        <Pressable
                            key={item.id}
                            accessibilityRole="button"
                            onPress={() => {
                                if (!item.read) read.mutate(item.id);

                                if (item.screen) {
                                    onClose();
                                    router.push(item.screen as Href);
                                }
                            }}
                            style={({ pressed }) => ({
                                flexDirection: 'row',
                                gap: space.md,
                                paddingHorizontal: space.lg,
                                paddingVertical: space.md + 2,
                                backgroundColor: pressed
                                    ? c.pressed
                                    : 'transparent',
                                borderTopWidth: index
                                    ? StyleSheet.hairlineWidth
                                    : 0,
                                borderTopColor: c.border,
                            })}
                        >
                            <View
                                style={{
                                    width: 8,
                                    height: 8,
                                    marginTop: 7,
                                    borderRadius: 4,
                                    backgroundColor: item.read
                                        ? 'transparent'
                                        : c.flame,
                                }}
                            />
                            <View style={{ flex: 1, gap: 3 }}>
                                <Text
                                    style={{
                                        ...(item.read ? sf.ui : sf.uiBold),
                                        fontSize: 16,
                                        lineHeight: 21,
                                        letterSpacing: -0.3,
                                        color: c.text,
                                    }}
                                >
                                    {item.title}
                                </Text>
                                {item.body ? (
                                    <Text
                                        style={{
                                            ...sf.body,
                                            fontSize: 14,
                                            lineHeight: 20,
                                            color: c.muted,
                                        }}
                                    >
                                        {item.body}
                                    </Text>
                                ) : null}
                                {item.createdAt ? (
                                    <Text
                                        style={{
                                            ...sf.body,
                                            fontSize: 12,
                                            color: c.muted,
                                        }}
                                    >
                                        {when(item.createdAt)}
                                    </Text>
                                ) : null}
                            </View>
                            {item.screen ? (
                                <Ionicons
                                    name="chevron-forward"
                                    size={17}
                                    color={c.tertiary}
                                    style={{ alignSelf: 'center' }}
                                />
                            ) : null}
                        </Pressable>
                    ))}
                </View>
            ) : null}
            {list.hasNextPage ? (
                <Button
                    title="Muat lebih banyak"
                    variant="outline"
                    loading={list.isFetchingNextPage}
                    onPress={() => void list.fetchNextPage()}
                />
            ) : null}
        </Sheet>
    );
}
