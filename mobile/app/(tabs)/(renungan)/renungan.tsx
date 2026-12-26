import { useInfiniteQuery } from '@tanstack/react-query';
import { FlatList, View } from 'react-native';

import { DevotionalCard } from '@/components/Cards';
import {
    Backdrop,
    Empty,
    ErrorState,
    Loading,
    useTopInset,
} from '@/components/ui';
import { PageTop } from '@/components/top-bar';
import { useTabBarInset } from '@/components/tab-inset';
import { api } from '@/lib/api';
import type { Devotional, Paginated } from '@/lib/types';
import { space } from '@/theme';

export default function DevotionalsScreen() {
    const inset = useTabBarInset();
    const top = useTopInset();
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

    return (
        <Backdrop top>
            <FlatList
                contentInsetAdjustmentBehavior="never"
                style={{ backgroundColor: 'transparent' }}
                contentContainerStyle={{
                    padding: space.lg,
                    paddingTop: top + space.xs,
                    paddingBottom: space.lg + inset,
                    gap: space.md,
                }}
                scrollIndicatorInsets={{ bottom: inset }}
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
                    <View style={{ gap: space.md }}>
                        <PageTop title="Renungan" />
                        {list.isPending ? <Loading /> : null}
                        {list.isError ? (
                            <ErrorState
                                error={list.error}
                                onRetry={() => void list.refetch()}
                            />
                        ) : undefined}
                    </View>
                }
                ListEmptyComponent={
                    list.isError || list.isPending ? undefined : (
                        <Empty icon="book-outline">Belum ada renungan</Empty>
                    )
                }
                ListFooterComponent={
                    list.isFetchingNextPage ? <Loading /> : <View />
                }
            />
        </Backdrop>
    );
}
