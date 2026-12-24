import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Share, View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Heading,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { ChurchEvent } from '@/lib/types';
import { radius, space, usePalette } from '@/theme';

export default function EventScreen() {
    const c = usePalette();
    const { slug } = useLocalSearchParams<{ slug: string }>();
    const query = useQuery({
        queryKey: ['event', slug],
        queryFn: () => api<{ data: ChurchEvent }>(`/events/${slug}`),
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
            {item.imageUrl ? (
                <Image
                    source={item.imageUrl}
                    style={{
                        width: '100%',
                        aspectRatio: 16 / 9,
                        borderRadius: radius.card,
                    }}
                    contentFit="cover"
                    transition={200}
                />
            ) : null}
            <View style={{ gap: space.xs, marginHorizontal: space.xs }}>
                <Label color={item.state === 'ongoing' ? c.success : undefined}>
                    {item.stateLabel}
                </Label>
                <Heading size={28}>{item.title}</Heading>
            </View>
            <MenuList>
                <MenuItem icon="calendar" tone="flame" title={item.dateLabel} />
                <MenuItem icon="time" tone="sky" title={item.timeLabel} />
                {item.location ? (
                    <MenuItem
                        icon="location"
                        tone="success"
                        title={item.location}
                    />
                ) : null}
            </MenuList>
            {item.summary || item.body ? (
                <Panel>
                    {item.summary ? (
                        <Body size={17}>{item.summary}</Body>
                    ) : null}
                    {item.body && item.body !== item.summary ? (
                        <Body>{item.body}</Body>
                    ) : null}
                </Panel>
            ) : null}
            {item.registrationUrl && item.state !== 'past' ? (
                <Button
                    title="Daftar kegiatan"
                    onPress={() =>
                        void WebBrowser.openBrowserAsync(item.registrationUrl!)
                    }
                />
            ) : null}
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
