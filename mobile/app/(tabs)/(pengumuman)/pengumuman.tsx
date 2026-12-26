import { useInfiniteQuery } from '@tanstack/react-query';

import { AnnouncementCard } from '@/components/Cards';
import { Button, Empty, ErrorState, Loading, Screen } from '@/components/ui';
import { PageTop } from '@/components/top-bar';
import { api } from '@/lib/api';
import type { Announcement, Paginated } from '@/lib/types';

/** Announcements, a tab of their own in the Jemaat app. */
export default function AnnouncementsScreen() {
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
    const items = list.data?.pages.flatMap((page) => page.data) ?? [];

    return (
        <Screen
            top
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <PageTop title="Pengumuman" />
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.isSuccess && items.length === 0 ? (
                <Empty icon="megaphone-outline">Belum ada pengumuman</Empty>
            ) : null}
            {items.map((item) => (
                <AnnouncementCard key={item.id} item={item} />
            ))}
            {list.hasNextPage ? (
                <Button
                    title={
                        list.isFetchingNextPage
                            ? 'Memuat…'
                            : 'Muat lebih banyak'
                    }
                    variant="outline"
                    disabled={list.isFetchingNextPage}
                    onPress={() => void list.fetchNextPage()}
                />
            ) : null}
        </Screen>
    );
}
