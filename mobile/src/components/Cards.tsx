import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { Announcement, ChurchEvent, Devotional } from '@/lib/types';
import { fonts, radius, space, usePalette } from '@/theme';

import { Body, Heading, Label, Panel } from './ui';

export function DevotionalCard({ item }: { item: Devotional }) {
    return (
        <Panel onPress={() => router.push(`/renungan/${item.slug}`)}>
            <Label>{item.dateLabel}</Label>
            <Heading size={20}>{item.title}</Heading>
            <Body muted size={14}>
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
                    color={item.state === 'ongoing' ? c.success : c.flameStrong}
                    background={
                        item.state === 'ongoing' ? c.successSoft : c.flameSoft
                    }
                >
                    {item.stateLabel}
                </Badge>
                <Text
                    style={{
                        fontFamily: fonts.uiBold,
                        color: c.muted,
                        fontSize: 12,
                    }}
                >
                    {item.timeLabel}
                </Text>
            </View>
            <Heading size={19}>{item.title}</Heading>
            <Body muted size={14}>
                {item.dateLabel}
                {item.location ? ` · ${item.location}` : ''}
            </Body>
        </Panel>
    );
}

export function AnnouncementCard({ item }: { item: Announcement }) {
    const c = usePalette();

    return (
        <Panel
            tone={item.isPinned ? 'flame' : 'plain'}
            onPress={() => router.push(`/pengumuman/${item.slug}`)}
        >
            <Label color={item.isPinned ? c.cross : c.gold}>
                {item.isPinned ? 'Disematkan' : item.dateLabel}
            </Label>
            <Heading size={18}>{item.title}</Heading>
            <Body muted size={14}>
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
            <Text style={{ fontFamily: fonts.uiBold, fontSize: 11, color }}>
                {children}
            </Text>
        </View>
    );
}
