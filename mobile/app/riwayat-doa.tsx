import { useInfiniteQuery } from '@tanstack/react-query';
import { FlatList, View } from 'react-native';

import {
    Backdrop,
    useContentTop,
    Body,
    Empty,
    ErrorState,
    Label,
    Loading,
    Screen,
    Notice,
    Panel,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Paginated, PrayerHistoryItem } from '@/lib/types';
import { space, usePalette } from '@/theme';

export default function PrayerHistoryScreen() {
    const contentTop = useContentTop();
    const c = usePalette();
    const list = useInfiniteQuery({
        queryKey: ['prayer-history'],
        queryFn: ({ pageParam }) =>
            api<Paginated<PrayerHistoryItem> & { remaining: number }>(
                `/prayer/history?page=${pageParam}`,
            ),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta.currentPage < last.meta.lastPage
                ? last.meta.currentPage + 1
                : undefined,
    });

    if (list.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );

    const color = (status: string) =>
        status === 'answered'
            ? c.success
            : status === 'prayed'
              ? c.muted
              : c.gold;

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
                onEndReached={() =>
                    list.hasNextPage &&
                    !list.isFetchingNextPage &&
                    void list.fetchNextPage()
                }
                refreshing={list.isRefetching}
                onRefresh={() => void list.refetch()}
                ListHeaderComponent={
                    <View style={{ gap: space.md }}>
                        {list.isError ? (
                            <ErrorState
                                error={list.error}
                                onRetry={() => void list.refetch()}
                            />
                        ) : null}
                        {list.data ? (
                            <Notice>
                                Sisa {list.data.pages[0]?.remaining ?? 0} pokok
                                doa minggu ini.
                            </Notice>
                        ) : null}
                    </View>
                }
                ListEmptyComponent={
                    list.isError ? undefined : (
                        <Empty icon="heart-outline">Belum ada pokok doa</Empty>
                    )
                }
                renderItem={({ item }) => (
                    <Panel>
                        <View
                            style={{
                                flexDirection: 'row',
                                justifyContent: 'space-between',
                            }}
                        >
                            <Label color={color(item.status)}>
                                {item.statusLabel}
                            </Label>
                            <Body muted size={12}>
                                {new Date(item.sentAt).toLocaleDateString(
                                    'id-ID',
                                    {
                                        day: 'numeric',
                                        month: 'long',
                                        year: 'numeric',
                                    },
                                )}
                            </Body>
                        </View>
                        <Body muted size={13}>
                            {item.category}
                        </Body>
                        <Body>{item.body}</Body>
                    </Panel>
                )}
            />
        </Backdrop>
    );
}
