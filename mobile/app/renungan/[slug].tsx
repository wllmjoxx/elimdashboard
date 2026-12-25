import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Share, Text } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Devotional } from '@/lib/types';
import { sf, usePalette } from '@/theme';

export default function DevotionalScreen() {
    const c = usePalette();
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const query = useQuery({
        queryKey: ['devotional', slug],
        queryFn: () => api<{ data: Devotional }>(`/devotionals/${slug}`),
    });
    const item = query.data?.data;

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!item)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    return (
        <Screen>
            <Label>{item.dateLabel}</Label>
            <Heading size={28}>{item.title}</Heading>
            <Panel tone="gold">
                {item.verse ? (
                    <Text
                        style={{
                            ...sf.bodySemi,
                            color: c.text,
                            fontSize: 17,
                            lineHeight: 26,
                        }}
                    >
                        “{item.verse}”
                    </Text>
                ) : null}
                <Label>{item.reference}</Label>
            </Panel>
            <Body size={17}>{item.body}</Body>
            <Button
                title="Bagikan"
                variant="outline"
                onPress={() =>
                    void Share.share({ message: `${item.title}\n${item.url}` })
                }
            />
        </Screen>
    );
}
