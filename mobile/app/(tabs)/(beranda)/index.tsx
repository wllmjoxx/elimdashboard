import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';

import {
    Band,
    Button,
    ErrorState,
    Heading,
    Loading,
    MenuItem,
    MenuList,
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
import { type NextService, nextService } from '@/lib/next-service';
import { useServiceHome } from '@/lib/portal';
import type { ChurchEvent, Devotional, Home, MySchedule } from '@/lib/types';
import { useSession } from '@/lib/session';
import { sf, type Palette, radius, space, usePalette } from '@/theme';

export default function HomeScreen() {
    const c = usePalette();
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
    const event = data?.events[0];
    // One that matters now; the rest is in its own tab.
    const notice = data?.announcements.find((item) => item.isPinned);
    const service = data ? nextService(data.schedule) : null;
    const duty = useWeekDuty();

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
                    <Greeting name={user?.name.split(' ')[0]} slide={slide} />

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
                                    <LivePlayer src={data.live.embed_url} />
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
                    ) : !data.live.upcoming && service ? (
                        <ServiceCard
                            service={service}
                            cover={data.coverUrl ?? null}
                        />
                    ) : null}

                    {duty || notice ? (
                        <MenuList>
                            {duty ? (
                                <MenuItem
                                    icon="hand-left-outline"
                                    title={duty.position}
                                    detail={`Tugas ${duty.dateLabel.split(',')[0]} · tiba ${duty.arriveBy.replace(':', '.')}`}
                                    onPress={() =>
                                        router.push('/pelayan/jadwal')
                                    }
                                />
                            ) : null}
                            {notice ? (
                                <MenuItem
                                    icon="megaphone-outline"
                                    title={notice.title}
                                    onPress={() =>
                                        router.push(
                                            `/pengumuman/${notice.slug}`,
                                        )
                                    }
                                />
                            ) : null}
                        </MenuList>
                    ) : null}

                    <QuickMenu c={c} />

                    {data.devotional ? (
                        <DevotionalTile item={data.devotional} />
                    ) : null}

                    {event ? (
                        <Section
                            title="Kegiatan"
                            more={() => router.push('/kegiatan')}
                        >
                            <Poster event={event} />
                        </Section>
                    ) : null}
                </>
            ) : null}
        </Screen>
    );
}

/** The person's own duty in the next seven days, if they serve. */
function useWeekDuty() {
    const { user } = useSession();
    const access = useServiceHome();
    const serves = !!access.data?.portals.some(
        (portal) => portal.key === 'pelayanan',
    );
    const schedule = useQuery({
        queryKey: ['my-schedule'],
        queryFn: () => api<MySchedule>('/pelayanan/jadwal'),
        enabled: !!user && serves,
    });

    return schedule.data?.duties.find((duty) => {
        if (duty.status !== 'assigned' || !duty.date) return false;

        const days =
            (Date.parse(`${duty.date}T23:59:59+07:00`) - Date.now()) /
            86_400_000;

        return days >= 0 && days < 8;
    });
}

/** Who is greeted and this year's theme; a tap opens its verse. */
function Greeting({
    name,
    slide,
}: {
    name?: string;
    slide?: Home['hero']['slides'][number];
}) {
    const c = usePalette();
    const [open, setOpen] = useState(false);

    return (
        <View style={{ gap: 4 }}>
            <Text
                accessibilityRole="header"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.7}
                style={{
                    ...sf.display,
                    fontSize: 32,
                    lineHeight: 39,
                    letterSpacing: -0.9,
                    color: c.text,
                }}
            >
                {name ? `Shalom, ${name}` : 'Selamat datang'}
            </Text>
            {slide?.title ? (
                <Pressable
                    disabled={!slide.verse}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    hitSlop={8}
                    onPress={() => {
                        tap();
                        setOpen(!open);
                    }}
                    style={{ gap: space.sm }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                        }}
                    >
                        <Text
                            numberOfLines={open ? 3 : 1}
                            style={{
                                ...sf.ui,
                                flexShrink: 1,
                                fontSize: 15,
                                lineHeight: 21,
                                color: c.muted,
                            }}
                        >
                            {slide.title}
                        </Text>
                        {slide.verse ? (
                            <Ionicons
                                name={open ? 'chevron-up' : 'chevron-down'}
                                size={15}
                                color={c.muted}
                            />
                        ) : null}
                    </View>
                    {open ? (
                        <Text
                            style={{
                                ...sf.body,
                                fontSize: 15,
                                lineHeight: 22,
                                color: c.text,
                            }}
                        >
                            {slide.verse}
                            {slide.reference ? ` (${slide.reference})` : ''}
                        </Text>
                    ) : null}
                </Pressable>
            ) : null}
        </View>
    );
}

/** The next service, over the church's picture; opens the whole schedule. */
function ServiceCard({
    service,
    cover,
}: {
    service: NextService;
    cover: string | null;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ibadah berikutnya: ${service.name}, ${service.when}. Buka jadwal`}
            onPress={() => {
                tap();
                router.push('/halaman/schedule');
            }}
            style={({ pressed }) => ({
                transform: [{ scale: pressed ? 0.985 : 1 }],
            })}
        >
            <Band padding={0}>
                <View
                    style={{
                        height: 210,
                        justifyContent: 'flex-end',
                        padding: space.xl,
                    }}
                >
                    {cover ? (
                        <>
                            <Image
                                source={cover}
                                contentFit="cover"
                                transition={250}
                                style={StyleSheet.absoluteFill}
                            />
                            <LinearGradient
                                colors={['rgba(0,0,0,0.1)', 'rgba(0,0,0,0.78)']}
                                style={StyleSheet.absoluteFill}
                            />
                        </>
                    ) : null}
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'flex-end',
                            gap: space.md,
                        }}
                    >
                        <View style={{ flex: 1, gap: 2 }}>
                            <Text
                                numberOfLines={1}
                                style={{
                                    ...sf.ui,
                                    fontSize: 15,
                                    color: 'rgba(255,255,255,0.82)',
                                }}
                            >
                                {service.name}
                            </Text>
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.7}
                                style={{
                                    ...sf.black,
                                    fontSize: 32,
                                    lineHeight: 38,
                                    letterSpacing: -0.9,
                                    color: '#ffffff',
                                }}
                            >
                                {service.when}
                            </Text>
                        </View>
                        <View
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 20,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: 'rgba(255,255,255,0.18)',
                            }}
                        >
                            <Ionicons
                                name="arrow-forward"
                                size={19}
                                color="#ffffff"
                            />
                        </View>
                    </View>
                </View>
            </Band>
        </Pressable>
    );
}

/** Today's reading: what it is called, nothing to read here yet. */
function DevotionalTile({ item }: { item: Devotional }) {
    const c = usePalette();

    return (
        <Panel onPress={() => router.push(`/renungan/${item.slug}`)}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.lg,
                }}
            >
                <LinearGradient
                    colors={['#fb923c', '#c2410c']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                        width: 60,
                        height: 60,
                        borderRadius: 17,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons name="book" size={26} color="#ffffff" />
                </LinearGradient>
                <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ ...sf.ui, fontSize: 13, color: c.muted }}>
                        Renungan
                    </Text>
                    <Text
                        numberOfLines={2}
                        style={{
                            ...sf.uiBold,
                            fontSize: 17,
                            lineHeight: 22,
                            letterSpacing: -0.3,
                            color: c.text,
                        }}
                    >
                        {item.title}
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
            </View>
        </Panel>
    );
}

/** The nearest event: its poster, name and day. */
function Poster({ event }: { event: ChurchEvent }) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => {
                tap();
                router.push(`/kegiatan/${event.slug}`);
            }}
            style={({ pressed }) => ({
                borderRadius: radius.card,
                overflow: 'hidden',
                backgroundColor: c.card,
                transform: [{ scale: pressed ? 0.985 : 1 }],
            })}
        >
            {event.imageUrl ? (
                <Image
                    source={event.imageUrl}
                    contentFit="cover"
                    transition={250}
                    style={{ width: '100%', aspectRatio: 16 / 9 }}
                />
            ) : null}
            <View style={{ padding: space.lg, gap: 2 }}>
                <Text
                    numberOfLines={2}
                    style={{
                        ...sf.uiBold,
                        fontSize: 18,
                        lineHeight: 23,
                        letterSpacing: -0.3,
                        color: c.text,
                    }}
                >
                    {event.title}
                </Text>
                <Text
                    numberOfLines={1}
                    style={{ ...sf.body, fontSize: 15, color: c.muted }}
                >
                    {event.dateLabel}
                </Text>
            </View>
        </Pressable>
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
