import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';

import {
    Backdrop,
    Body,
    Empty,
    ErrorState,
    Heading,
    Loading,
    Screen,
    useContentTop,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Album, Photo } from '@/lib/types';
import { sf, space } from '@/theme';

export default function AlbumScreen() {
    const contentTop = useContentTop();
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const query = useQuery({
        queryKey: ['album', slug],
        queryFn: () =>
            api<{ data: Album; photos: Photo[] }>(`/gallery/${slug}`),
    });
    const [open, setOpen] = useState<Photo | null>(null);

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!query.data)
        return (
            <View style={{ padding: space.lg }}>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </View>
        );

    return (
        <>
            <Backdrop>
                <FlatList
                    contentInsetAdjustmentBehavior="never"
                    style={{ backgroundColor: 'transparent' }}
                    numColumns={3}
                    data={query.data.photos}
                    keyExtractor={(item) => String(item.id)}
                    ListEmptyComponent={
                        <Empty icon="images-outline">Belum ada foto</Empty>
                    }
                    ListHeaderComponent={
                        <View
                            style={{
                                padding: space.lg,
                                paddingTop: contentTop + space.lg,
                                gap: space.sm,
                            }}
                        >
                            <Heading size={22}>{query.data.data.title}</Heading>
                            {query.data.data.description ? (
                                <Body muted>{query.data.data.description}</Body>
                            ) : null}
                        </View>
                    }
                    renderItem={({ item }) => (
                        <Pressable
                            style={{ flex: 1 / 3, aspectRatio: 1, padding: 1 }}
                            onPress={() => setOpen(item)}
                        >
                            <Image
                                source={item.thumbnailUrl}
                                style={{ flex: 1 }}
                                contentFit="cover"
                                recyclingKey={String(item.id)}
                            />
                        </Pressable>
                    )}
                />
            </Backdrop>
            <Modal
                visible={!!open}
                transparent
                animationType="fade"
                onRequestClose={() => setOpen(null)}
            >
                <Pressable
                    style={{
                        flex: 1,
                        backgroundColor: 'rgba(0,0,0,0.95)',
                        justifyContent: 'center',
                    }}
                    onPress={() => setOpen(null)}
                >
                    {open ? (
                        <Image
                            source={open.url}
                            style={{ width: '100%', height: '80%' }}
                            contentFit="contain"
                        />
                    ) : null}
                    {open?.caption ? (
                        <Text
                            style={{
                                ...sf.body,
                                color: '#fff',
                                padding: space.lg,
                                textAlign: 'center',
                            }}
                        >
                            {open.caption}
                        </Text>
                    ) : null}
                </Pressable>
            </Modal>
        </>
    );
}
