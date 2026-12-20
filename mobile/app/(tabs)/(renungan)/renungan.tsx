import { useInfiniteQuery } from '@tanstack/react-query';
import { FlatList, View } from 'react-native';

import { DevotionalCard } from '@/components/Cards';
import { Empty, ErrorState, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import type { Devotional, Paginated } from '@/lib/types';
import { space, usePalette } from '@/theme';

export default function DevotionalsScreen() {
    const c = usePalette();
    const list = useInfiniteQuery({
        queryKey: ['devotionals'],
        queryFn: ({ pageParam }) =>
            api<Paginated<Devotional>>(`/devotionals?page=${pageParam}`),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.currentPage < last.meta.lastPage
                ? last.meta.currentPage + 1
                : undefined,
    });
    const items = list.data?.pages.flatMap((page) => page.data) ?? [];

    if (list.isPending) return <Loading />;

    return (
        <FlatList
            contentInsetAdjustmentBehavior="automatic"
            style={{ backgroundColor: c.background }}
            contentContainerStyle={{ padding: space.lg, gap: space.md }}
            data={items}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => <DevotionalCard item={item} />}
            onEndReached={() =>
                list.hasNextPage &&
                !list.isFetchingNextPage &&
                void list.fetchNextPage()
            }
            onEndReachedThreshold={0.4}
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
                    <Empty>Belum ada renungan yang terbit.</Empty>
                )
            }
            ListFooterComponent={
                list.isFetchingNextPage ? <Loading /> : <View />
            }
        />
    );
}
