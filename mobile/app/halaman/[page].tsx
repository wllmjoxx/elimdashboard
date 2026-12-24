import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import {
    Body,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { ScheduleGroup } from '@/lib/types';
import { space, usePalette } from '@/theme';

const titles: Record<string, string> = {
    about: 'Tentang',
    schedule: 'Jadwal Ibadah',
    contact: 'Kontak',
    privacy: 'Kebijakan Privasi',
};

interface Page {
    sections: { key: string; content: Record<string, unknown> }[];
    scheduleGroups: ScheduleGroup[];
}

/**
 * Landing sections as plain text: every string field becomes a paragraph,
 * lists become bullet points. Keeps the app in step with whatever Admin
 * edits, without a screen per section.
 */
export default function InfoPage() {
    const c = usePalette();
    const { page } = useLocalSearchParams<{ page: string }>();
    const query = useQuery({
        queryKey: ['page', page],
        queryFn: () => api<Page>(`/pages/${page}`),
    });

    return (
        <Screen>
            <Stack.Screen options={{ title: titles[page] ?? '' }} />
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {query.data?.sections.map((section) => (
                <View key={section.key} style={{ gap: space.sm }}>
                    {typeof section.content.title === 'string' ? (
                        <View style={{ marginHorizontal: space.xs }}>
                            <Heading size={22}>{section.content.title}</Heading>
                        </View>
                    ) : null}
                    <Panel>
                        <Content value={section.content} />
                    </Panel>
                </View>
            ))}
            {query.data?.scheduleGroups.map((group) => (
                <Panel key={group.category}>
                    <Label color={c.gold}>{group.label}</Label>
                    {group.items.map((item) => (
                        <Body key={item.id}>
                            {item.day} {item.time} · {item.name}
                            {item.location ? ` (${item.location})` : ''}
                        </Body>
                    ))}
                </Panel>
            ))}
        </Screen>
    );
}

const hidden = new Set([
    'title',
    'photo_url',
    'image_url',
    'maps_query',
    'button_url',
    'url',
    'layout',
]);

function Content({ value }: { value: unknown }): React.ReactNode {
    if (typeof value === 'string') {
        return value.startsWith('http') ? null : <Body>{value}</Body>;
    }

    if (Array.isArray(value)) {
        return value.map((item, index) => <Content key={index} value={item} />);
    }

    if (value && typeof value === 'object') {
        return Object.entries(value as Record<string, unknown>)
            .filter(([key]) => !hidden.has(key))
            .map(([key, item]) => <Content key={key} value={item} />);
    }

    return null;
}
