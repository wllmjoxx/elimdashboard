import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { Announcement, ChurchEvent, Devotional } from '@/lib/types';
import { sf, radius, space, usePalette } from '@/theme';

import { Body, Heading, Label, Panel } from './ui';

export function DevotionalCard({ item }: { item: Devotional }) {
    return (
        <Panel onPress={() => router.push(`/renungan/${item.slug}`)}>
            <Label>{item.dateLabel}</Label>
            <Heading size={20}>{item.title}</Heading>
            <Body muted size={15}>
                {item.reference} · {item.excerpt}
            </Body>
        </Panel>
    );
}

export function EventCard({ item }: { item: ChurchEvent }) {
    const c = usePalette();

    return (
        <Panel onPress={() => router.push(`/kegiatan/${item.slug}`)}>
            <View
                style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: space.sm,
                }}
            >
                <Badge
                    color={item.state === 'ongoing' ? c.success : c.muted}
                    background={
                        item.state === 'ongoing' ? c.successSoft : c.fill
                    }
                >
                    {item.stateLabel}
                </Badge>
                <Text
                    style={{
                        ...sf.uiBold,
                        color: c.muted,
                        fontSize: 13,
                    }}
                >
                    {item.timeLabel}
                </Text>
            </View>
            <Heading size={19}>{item.title}</Heading>
            <Body muted size={15}>
                {item.dateLabel}
                {item.placeLabel ? ` · ${item.placeLabel}` : ''}
            </Body>
        </Panel>
    );
}

export function AnnouncementCard({ item }: { item: Announcement }) {
    const c = usePalette();

    return (
        <Panel onPress={() => router.push(`/pengumuman/${item.slug}`)}>
            <Label color={item.isPinned ? c.flame : undefined}>
                {item.isPinned ? 'Disematkan' : item.dateLabel}
            </Label>
            <Heading size={18}>{item.title}</Heading>
            <Body muted size={15}>
                {item.excerpt}
            </Body>
        </Panel>
    );
}

/** Small rounded status pill. */
function Badge({
    children,
    color,
    background,
}: {
    children: React.ReactNode;
    color: string;
    background: string;
}) {
    return (
        <View
            style={{
                backgroundColor: background,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 4,
                alignSelf: 'flex-start',
            }}
        >
            <Text style={{ ...sf.uiBold, fontSize: 12, color }}>
                {children}
            </Text>
        </View>
    );
}
