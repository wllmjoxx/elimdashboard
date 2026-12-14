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
import { usePalette } from '@/theme';

export default function DevotionalScreen() {
    const c = usePalette();
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const query = useQuery({
        queryKey: ['devotional', slug],
        queryFn: () => api<{ data: Devotional }>(`/devotionals/${slug}`),
    });
    const item = query.data?.data;

    if (query.isPending) return <Loading />;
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
            <Panel style={{ borderLeftWidth: 3, borderLeftColor: c.gold }}>
                {item.verse ? (
                    <Text
                        style={{
                            color: c.text,
                            fontStyle: 'italic',
                            fontSize: 16,
                            lineHeight: 25,
                        }}
                    >
                        “{item.verse}”
                    </Text>
                ) : null}
                <Label color={c.gold}>{item.reference}</Label>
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
