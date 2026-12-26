import { useInfiniteQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { FlatList, Pressable, View } from 'react-native';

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
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Album, Paginated } from '@/lib/types';
import { space, usePalette } from '@/theme';

type Gallery = Paginated<Album> & {
    source: 'albums' | 'instagram' | 'both';
    instagram: {
        username: string;
        profileUrl: string;
        posts: {
            id: string;
            image: string;
            permalink: string;
            caption: string | null;
        }[];
    } | null;
};

export default function GalleryScreen() {
    const contentTop = useContentTop();
    const c = usePalette();
    const list = useInfiniteQuery({
        queryKey: ['gallery'],
        queryFn: ({ pageParam }) => api<Gallery>(`/gallery?page=${pageParam}`),
        initialPageParam: 1,
        getNextPageParam: (last) =>
            last.meta && last.meta.currentPage < last.meta.lastPage
                ? last.meta.currentPage + 1
                : undefined,
    });

    if (list.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (list.isError)
        return (
            <View style={{ padding: space.lg }}>
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            </View>
        );

    const first = list.data.pages[0];
    const instagram = first?.instagram;

    if (instagram && first?.source === 'instagram') {
        return (
            <Backdrop>
                <FlatList
                    contentInsetAdjustmentBehavior="never"
                    style={{ backgroundColor: 'transparent' }}
                    numColumns={3}
                    data={instagram.posts}
                    keyExtractor={(item) => item.id}
                    ListHeaderComponent={
                        <View
                            style={{
                                padding: space.lg,
                                paddingTop: contentTop + space.lg,
                                gap: space.sm,
                            }}
                        >
                            <Label>Instagram</Label>
                            <Heading size={22}>@{instagram.username}</Heading>
                            <Button
                                title="Buka Instagram"
                                variant="outline"
                                onPress={() =>
                                    void WebBrowser.openBrowserAsync(
                                        instagram.profileUrl,
                                    )
                                }
                            />
                        </View>
                    }
                    renderItem={({ item }) => (
                        <Pressable
                            style={{ flex: 1 / 3, aspectRatio: 1, padding: 1 }}
                            onPress={() =>
                                void WebBrowser.openBrowserAsync(item.permalink)
                            }
                        >
                            <Image
                                source={item.image}
                                style={{ flex: 1 }}
                                contentFit="cover"
                            />
                        </Pressable>
                    )}
                />
            </Backdrop>
        );
    }

    return (
        <Backdrop>
            <FlatList
                contentInsetAdjustmentBehavior="never"
                style={{ backgroundColor: 'transparent' }}
                contentContainerStyle={{
                    padding: space.lg,
                    paddingTop: contentTop + space.lg,
                    gap: space.lg,
                }}
                data={list.data.pages.flatMap((page) => page.data)}
                keyExtractor={(item) => String(item.id)}
                onEndReached={() =>
                    list.hasNextPage &&
                    !list.isFetchingNextPage &&
                    void list.fetchNextPage()
                }
                refreshing={list.isRefetching}
                onRefresh={() => void list.refetch()}
                ListHeaderComponent={
                    instagram ? (
                        <Button
                            title={`Lihat Instagram @${instagram.username}`}
                            variant="outline"
                            onPress={() =>
                                void WebBrowser.openBrowserAsync(
                                    instagram.profileUrl,
                                )
                            }
                        />
                    ) : undefined
                }
                ListEmptyComponent={
                    <Empty icon="images-outline">Belum ada album</Empty>
                }
                renderItem={({ item }) => (
                    <Pressable
                        onPress={() => router.push(`/galeri/${item.slug}`)}
                        style={{ gap: space.sm }}
                    >
                        {item.coverUrl ? (
                            <Image
                                source={item.coverUrl}
                                style={{ width: '100%', aspectRatio: 3 / 2 }}
                                contentFit="cover"
                                transition={200}
                            />
                        ) : null}
                        <Label>
                            {item.eventDateLabel ??
                                `${item.photoCount ?? 0} foto`}
                        </Label>
                        <Heading size={19}>{item.title}</Heading>
                        {item.description ? (
                            <Body muted size={14}>
                                {item.description}
                            </Body>
                        ) : null}
                    </Pressable>
                )}
            />
        </Backdrop>
    );
}
