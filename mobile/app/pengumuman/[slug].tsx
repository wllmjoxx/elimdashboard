import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Share } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Heading,
    Label,
    Loading,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Announcement } from '@/lib/types';

export default function AnnouncementScreen() {
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const query = useQuery({
        queryKey: ['announcement', slug],
        queryFn: () => api<{ data: Announcement }>(`/announcements/${slug}`),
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
            <Heading size={26}>{item.title}</Heading>
            <Body size={16}>{item.body}</Body>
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
