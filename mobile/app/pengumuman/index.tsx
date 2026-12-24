import { useInfiniteQuery } from '@tanstack/react-query';
import { FlatList } from 'react-native';

import { AnnouncementCard } from '@/components/Cards';
import {
    Backdrop,
    useContentTop,
    Empty,
    ErrorState,
    Loading,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Announcement, Paginated } from '@/lib/types';
import { space } from '@/theme';

export default function AnnouncementsScreen() {
    const contentTop = useContentTop();
    const list = useInfiniteQuery({
        queryKey: ['announcements'],
        queryFn: ({ pageParam }) =>
            api<Paginated<Announcement>>(`/announcements?page=${pageParam}`),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.currentPage < last.meta.lastPage
                ? last.meta.currentPage + 1
                : undefined,
    });

    if (list.isPending) return <Loading />;

    return (
        <Backdrop>
            <FlatList
                contentInsetAdjustmentBehavior="never"
                style={{ backgroundColor: 'transparent' }}
                contentContainerStyle={{
                    padding: space.lg,
                    paddingTop: contentTop + space.lg,
                    gap: space.md,
                }}
                data={list.data?.pages.flatMap((page) => page.data) ?? []}
                keyExtractor={(item) => String(item.id)}
                renderItem={({ item }) => <AnnouncementCard item={item} />}
                onEndReached={() =>
                    list.hasNextPage &&
                    !list.isFetchingNextPage &&
                    void list.fetchNextPage()
                }
                refreshing={list.isRefetching}
                onRefresh={() => void list.refetch()}
                ListHeaderComponent={
                    list.isError ? (
                        <ErrorState
                            error={list.error}
                            onRetry={() => void list.refetch()}
                        />
                    ) : undefined
                }
                ListEmptyComponent={
                    list.isError ? undefined : (
                        <Empty>Belum ada pengumuman.</Empty>
                    )
                }
            />
        </Backdrop>
    );
}
