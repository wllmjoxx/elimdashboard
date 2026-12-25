import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

import {
    AnnouncementCard,
    DevotionalCard,
    EventCard,
} from '@/components/Cards';
import {
    Band,
    Body,
    Button,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
    SectionTitle,
    tap,
} from '@/components/ui';
import { BrandTop } from '@/components/top-bar';
import { LivePlayer } from '@/components/live-player';
import { UpcomingLive } from '@/components/upcoming-live';
import { splitTitle } from '@/lib/youtube';
import { api } from '@/lib/api';
import type { Home } from '@/lib/types';
import { useSession } from '@/lib/session';
import { sf, type Palette, radius, space, usePalette } from '@/theme';

export default function HomeScreen() {
    const c = usePalette();
    const [liveAuthor, setLiveAuthor] = useState<string | null>(null);
    const home = useQuery({
        queryKey: ['home'],
        queryFn: () => api<Home>('/home'),
        staleTime: 30_000,
    });
    const { refetch } = home;
    const refreshLive = useCallback(() => void refetch(), [refetch]);
    const { user } = useSession();
    const data = home.data;
    const slide = data?.hero.slides[0];

    return (
        <Screen
            top
            refreshing={home.isRefetching}
            onRefresh={() => void home.refetch()}
        >
            <BrandTop />
            {home.isPending ? <Loading /> : null}
            {home.isError ? (
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            ) : null}

            {data ? (
                <>
                    {!data.live.is_live && data.live.upcoming ? (
                        <Band>
                            <UpcomingLive
                                startsAt={data.live.upcoming.starts_at}
                                thumbnail={data.live.upcoming.thumbnail}
                                onStart={refreshLive}
                            />
                            <Heading color={c.bandText} size={28}>
                                {data.live.upcoming.title ?? 'Ibadah live'}
                            </Heading>
                            <Pressable
                                accessibilityRole="link"
                                onPress={() =>
                                    void Linking.openURL(
                                        data.live.upcoming!.url,
                                    )
                                }
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 6,
                                }}
                            >
                                <Ionicons
                                    name="notifications-outline"
                                    size={14}
                                    color={c.bandText}
                                />
                                <Text
                                    style={{
                                        ...sf.ui,
                                        fontSize: 13,
                                        color: c.bandText,
                                        opacity: 0.8,
                                    }}
                                >
                                    Ingatkan saya di YouTube
                                </Text>
                            </Pressable>
                        </Band>
                    ) : null}
                    {data.live.is_live ? (
                        <Band>
                            {data.live.embed_url ? (
                                <View
                                    style={{
                                        // The video's own shape; upright
                                        // streams sit narrower in the middle.
                                        aspectRatio: data.live.aspect ?? 16 / 9,
                                        width:
                                            (data.live.aspect ?? 2) < 1
                                                ? '62%'
                                                : '100%',
                                        alignSelf: 'center',
                                        backgroundColor: '#000',
                                        borderRadius: radius.field,
                                        overflow: 'hidden',
                                    }}
                                >
                                    <LivePlayer
                                        src={data.live.embed_url}
                                        onAuthor={setLiveAuthor}
                                    />
                                </View>
                            ) : null}
                            {(() => {
                                const { main, detail } = splitTitle(
                                    data.live.title ??
                                        'Ibadah sedang berlangsung',
                                );

                                return (
                                    <View style={{ gap: 4 }}>
                                        <Heading
                                            color={c.bandText}
                                            size={main.length > 38 ? 22 : 28}
                                        >
                                            {main}
                                        </Heading>
                                        {detail ? (
                                            <Text
                                                numberOfLines={1}
                                                style={{
                                                    ...sf.uiBold,
                                                    fontSize: 15,
                                                    color: c.bandText,
                                                    opacity: 0.7,
                                                }}
                                            >
                                                {detail}
                                            </Text>
                                        ) : null}
                                    </View>
                                );
                            })()}
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.sm,
                                }}
                            >
                                <View
                                    style={{
                                        width: 34,
                                        height: 34,
                                        borderRadius: 17,
                                        overflow: 'hidden',
                                        backgroundColor:
                                            'rgba(255,255,255,0.12)',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {data.logoUrl ? (
                                        <Image
                                            source={data.logoUrl}
                                            contentFit="contain"
                                            style={{ width: 26, height: 26 }}
                                        />
                                    ) : (
                                        <Ionicons
                                            name="flame"
                                            size={18}
                                            color={c.flame}
                                        />
                                    )}
                                </View>
                                <Text
                                    numberOfLines={1}
                                    style={{
                                        ...sf.uiBold,
                                        flex: 1,
                                        fontSize: 15,
                                        color: c.bandText,
                                    }}
                                >
                                    {liveAuthor ?? 'GGP Elim'}
                                </Text>
                            </View>
                            {data.live.url ? (
                                data.live.embed_url ? (
                                    <Pressable
                                        accessibilityRole="link"
                                        onPress={() =>
                                            void Linking.openURL(data.live.url!)
                                        }
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 6,
                                        }}
                                    >
                                        <Ionicons
                                            name="open-outline"
                                            size={14}
                                            color={c.bandText}
                                        />
                                        <Text
                                            style={{
                                                ...sf.ui,
                                                fontSize: 13,
                                                color: c.bandText,
                                                opacity: 0.8,
                                            }}
                                        >
                                            Tonton di YouTube
                                        </Text>
                                    </Pressable>
                                ) : (
                                    <Button
                                        title="Tonton live"
                                        onPress={() =>
                                            void Linking.openURL(data.live.url!)
                                        }
                                    />
                                )
                            ) : null}
                        </Band>
                    ) : (
                        <>
                            <Band>
                                <Text
                                    accessibilityRole="header"
                                    style={{
                                        ...sf.black,
                                        fontSize: 38,
                                        lineHeight: 42,
                                        letterSpacing: -1.2,
                                        color: '#ffffff',
                                    }}
                                >
                                    {user
                                        ? `Shalom,\n${user.name.split(' ')[0]}`
                                        : 'Selamat\ndatang'}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.ui,
                                        fontSize: 16,
                                        lineHeight: 22,
                                        color: 'rgba(255,255,255,0.82)',
                                    }}
                                >
                                    GGP Elim Ciputat, Rumah Kasih Karunia
                                </Text>
                            </Band>

                            <Panel>
                                <Label>
                                    {slide?.eyebrow ??
                                        data.hero.headline ??
                                        'Tema'}
                                </Label>
                                <Heading size={22}>
                                    {slide?.title ??
                                        data.hero.subheadline ??
                                        'GGP Elim Ciputat'}
                                </Heading>
                                {slide?.verse ? (
                                    <Text
                                        style={{
                                            ...sf.body,
                                            color: c.muted,
                                            fontSize: 15,
                                            lineHeight: 22,
                                        }}
                                    >
                                        “{slide.verse}”{' '}
                                        {slide.reference
                                            ? `— ${slide.reference}`
                                            : ''}
                                    </Text>
                                ) : null}
                            </Panel>
                        </>
                    )}

                    <QuickMenu c={c} />

                    {data.announcements.length > 0 ? (
                        <Section
                            title="Pengumuman"
                            more={() => router.push('/pengumuman')}
                        >
                            {data.announcements.map((item) => (
                                <AnnouncementCard key={item.id} item={item} />
                            ))}
                        </Section>
                    ) : null}

                    {data.devotional ? (
                        <Section
                            title="Renungan harian"
                            more={() => router.push('/renungan')}
                        >
                            <DevotionalCard item={data.devotional} />
                        </Section>
                    ) : null}

                    {data.events.length > 0 ? (
                        <Section
                            title="Kegiatan"
                            more={() => router.push('/kegiatan')}
                        >
                            {data.events.map((item) => (
                                <EventCard key={item.id} item={item} />
                            ))}
                        </Section>
                    ) : null}

                    {data.schedule.length > 0 ? (
                        <Section title="Jadwal ibadah">
                            <Panel>
                                {data.schedule.map((group, g) => (
                                    <View
                                        key={group.category}
                                        style={{
                                            gap: 2,
                                            paddingTop: g ? space.md : 0,
                                            marginTop: g ? space.sm : 0,
                                            borderTopWidth: g
                                                ? StyleSheet.hairlineWidth
                                                : 0,
                                            borderTopColor: c.border,
                                        }}
                                    >
                                        <Label>{group.label}</Label>
                                        {group.items.map((item) => (
                                            <View
                                                key={item.id}
                                                style={{
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: space.md,
                                                    minHeight: 34,
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        ...sf.uiBold,
                                                        width: 50,
                                                        fontSize: 16,
                                                        fontVariant: [
                                                            'tabular-nums',
                                                        ],
                                                        color: c.text,
                                                    }}
                                                >
                                                    {item.time}
                                                </Text>
                                                <Text
                                                    style={{
                                                        ...sf.body,
                                                        flex: 1,
                                                        fontSize: 16,
                                                        lineHeight: 21,
                                                        color: c.text,
                                                    }}
                                                >
                                                    {item.name}
                                                </Text>
                                                <Text
                                                    style={{
                                                        ...sf.body,
                                                        fontSize: 15,
                                                        color: c.muted,
                                                    }}
                                                >
                                                    {item.day}
                                                </Text>
                                            </View>
                                        ))}
                                    </View>
                                ))}
                            </Panel>
                        </Section>
                    ) : null}

                    {data.testimonies.length > 0 ? (
                        <Section
                            title="Kesaksian"
                            more={() => router.push('/kesaksian')}
                        >
                            {data.testimonies.slice(0, 2).map((item) => (
                                <Panel key={item.id}>
                                    <Label>{item.category}</Label>
                                    <Heading size={18}>{item.title}</Heading>
                                    <Body muted size={14}>
                                        {item.excerpt}
                                    </Body>
                                    <Body size={13}>— {item.name}</Body>
                                </Panel>
                            ))}
                        </Section>
                    ) : null}

                    {data.contact ? (
                        <Panel>
                            <Label>{data.contact.title ?? 'Kontak'}</Label>
                            {data.contact.address ? (
                                <Body>{data.contact.address}</Body>
                            ) : null}
                            {data.contact.hours ? (
                                <Body muted>{data.contact.hours}</Body>
                            ) : null}
                            <View
                                style={{ flexDirection: 'row', gap: space.sm }}
                            >
                                {data.contact.whatsapp ? (
                                    <View style={{ flex: 1 }}>
                                        <Button
                                            title="WhatsApp"
                                            onPress={() =>
                                                void Linking.openURL(
                                                    `https://wa.me/${data.contact!.whatsapp!.replace(/\D/g, '').replace(/^0/, '62')}`,
                                                )
                                            }
                                        />
                                    </View>
                                ) : null}
                                {data.contact.maps_query ? (
                                    <View style={{ flex: 1 }}>
                                        <Button
                                            title="Peta"
                                            variant="outline"
                                            onPress={() =>
                                                void Linking.openURL(
                                                    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.contact!.maps_query!)}`,
                                                )
                                            }
                                        />
                                    </View>
                                ) : null}
                            </View>
                        </Panel>
                    ) : null}
                </>
            ) : null}
        </Screen>
    );
}

function Section({
    title,
    more,
    children,
}: {
    title: string;
    more?: () => void;
    children: React.ReactNode;
}) {
    return (
        <View style={{ gap: space.lg + 4 }}>
            <SectionTitle
                action={more ? 'Lihat semua' : undefined}
                onAction={more}
            >
                {title}
            </SectionTitle>
            {children}
        </View>
    );
}

const quick: {
    title: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
}[] = [
    { title: 'Galeri', icon: 'images-outline', href: '/galeri' },
    {
        title: 'Kesaksian',
        icon: 'chatbubble-ellipses-outline',
        href: '/kesaksian',
    },
    { title: 'Tentang', icon: 'book-outline', href: '/halaman/about' },
    { title: 'Kontak', icon: 'call-outline', href: '/halaman/contact' },
];

/** Shortcuts as app icons: one-colour glyph on a tile, name under it. */
function QuickMenu({ c }: { c: Palette }) {
    return (
        <View style={{ flexDirection: 'row' }}>
            {quick.map((item) => (
                <Pressable
                    key={item.href}
                    accessibilityRole="button"
                    accessibilityLabel={item.title}
                    onPress={() => {
                        tap();
                        router.push(item.href as never);
                    }}
                    style={({ pressed }) => ({
                        flex: 1,
                        alignItems: 'center',
                        gap: 7,
                        opacity: pressed ? 0.6 : 1,
                    })}
                >
                    <View
                        style={{
                            width: 60,
                            height: 60,
                            borderRadius: 17,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: c.card,
                        }}
                    >
                        <Ionicons name={item.icon} size={26} color={c.text} />
                    </View>
                    <Text
                        numberOfLines={1}
                        style={{ ...sf.ui, fontSize: 13, color: c.text }}
                    >
                        {item.title}
                    </Text>
                </Pressable>
            ))}
        </View>
    );
}
