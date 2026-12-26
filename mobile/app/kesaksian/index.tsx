import { useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, View } from 'react-native';

import {
    Backdrop,
    useContentTop,
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    Screen,
    Panel,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Paginated, Testimony } from '@/lib/types';
import { space, usePalette } from '@/theme';

export default function TestimoniesScreen() {
    const contentTop = useContentTop();
    const c = usePalette();
    const list = useInfiniteQuery({
        queryKey: ['testimonies'],
        queryFn: ({ pageParam }) =>
            api<Paginated<Testimony>>(`/testimonies?page=${pageParam}`),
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
                        <Button
                            title="Bagikan kesaksian Anda"
                            onPress={() => router.push('/kesaksian/kirim')}
                        />
                        {list.isError ? (
                            <ErrorState
                                error={list.error}
                                onRetry={() => void list.refetch()}
                            />
                        ) : null}
                    </View>
                }
                ListEmptyComponent={
                    list.isError ? undefined : (
                        <Empty icon="chatbubble-ellipses-outline">
                            Belum ada kesaksian
                        </Empty>
                    )
                }
                renderItem={({ item }) => (
                    <Panel>
                        <Label>{item.category}</Label>
                        <Heading size={18}>{item.title}</Heading>
                        <Body>{item.body}</Body>
                        <Body muted size={13}>
                            — {item.name}
                        </Body>
                    </Panel>
                )}
            />
        </Backdrop>
    );
}
