import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';

import {
    AnnouncementCard,
    DevotionalCard,
    EventCard,
} from '@/components/Cards';
import {
    IconOrb,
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
import { PageTop } from '@/components/top-bar';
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
            <TopBar
                actions={[
                    {
                        icon: user ? 'person-outline' : 'log-in-outline',
                        label: user ? 'Profil saya' : 'Masuk',
                        onPress: () => router.push(user ? '/profil' : '/masuk'),
                    },
                    {
                        icon: 'settings-outline',
                        label: 'Pengaturan',
                        onPress: () => router.push('/pengaturan'),
                    },
                ]}
            />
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
                            <Band padding={space.xl + 4}>
                                <Label>
                                    Gereja Gerakan Pentakosta · Ciputat
                                </Label>
                                <Text
                                    accessibilityRole="header"
                                    style={{
                                        ...sf.black,
                                        fontSize: 44,
                                        lineHeight: 42,
                                        letterSpacing: -1.6,
                                        color: '#ffffff',
                                    }}
                                >
                                    {user
                                        ? `Shalom,\n${user.name.split(' ')[0]}!`
                                        : 'Selamat\nDatang'}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 15,
                                        color: '#ffffff',
                                    }}
                                >
                                    di GGP ELIM Rumah Kasih Karunia
                                </Text>
                            </Band>

                            <Panel tone="flame">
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
                            title="Renungan Harian"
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
                        <Section title="Jadwal Ibadah">
                            <Panel>
                                {data.schedule.map((group, g) => (
                                    <View
                                        key={group.category}
                                        style={{
                                            gap: space.sm,
                                            paddingTop: g ? space.md : 0,
                                            borderTopWidth: g ? 1 : 0,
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
                                                }}
                                            >
                                                {/* Same width for every time, so the names line up. */}
                                                <View
                                                    style={{
                                                        width: 64,
                                                        alignItems: 'center',
                                                        backgroundColor:
                                                            c.flameSoft,
                                                        borderRadius:
                                                            radius.pill,
                                                        paddingVertical: 5,
                                                    }}
                                                >
                                                    <Text
                                                        style={{
                                                            ...sf.uiBold,
                                                            fontSize: 13,
                                                            color: c.flameStrong,
                                                            fontVariant: [
                                                                'tabular-nums',
                                                            ],
                                                        }}
                                                    >
                                                        {item.time}
                                                    </Text>
                                                </View>
                                                <Text
                                                    numberOfLines={2}
                                                    style={{
                                                        ...sf.ui,
                                                        flex: 1,
                                                        fontSize: 15,
                                                        lineHeight: 20,
                                                        color: c.text,
                                                    }}
                                                >
                                                    {item.name}
                                                </Text>
                                                <Text
                                                    numberOfLines={1}
                                                    style={{
                                                        ...sf.ui,
                                                        width: 64,
                                                        textAlign: 'right',
                                                        fontSize: 14,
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
                                <Panel key={item.id} tone="iris">
                                    <Label color={c.iris}>
                                        {item.category}
                                    </Label>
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
                        <Panel tone="gold">
                            <Label color={c.gold}>
                                {data.contact.title ?? 'Kontak'}
                            </Label>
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
        <View style={{ gap: space.md }}>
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
    tone: 'flameSoft' | 'skySoft' | 'irisSoft' | 'successSoft';
}[] = [
    {
        title: 'Galeri',
        icon: 'images-outline',
        href: '/galeri',
        tone: 'skySoft',
    },
    {
        title: 'Kesaksian',
        icon: 'chatbubble-ellipses-outline',
        href: '/kesaksian',
        tone: 'irisSoft',
    },
    {
        title: 'Tentang',
        icon: 'information-circle-outline',
        href: '/halaman/about',
        tone: 'successSoft',
    },
    {
        title: 'Kontak',
        icon: 'call-outline',
        href: '/halaman/contact',
        tone: 'flameSoft',
    },
];

type Orb = 'flame' | 'gold' | 'iris' | 'sky' | 'success';

/** Shortcuts to the other pages, as pills like the website's menu. */
function QuickMenu({ c }: { c: Palette }) {
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm }}
            style={{ marginHorizontal: -space.lg }}
        >
            <View style={{ width: space.lg - space.sm }} />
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
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.sm,
                        paddingLeft: 6,
                        paddingRight: space.lg,
                        height: 44,
                        borderRadius: radius.pill,
                        backgroundColor: pressed ? c.pressed : c.card,
                    })}
                >
                    <IconOrb
                        icon={item.icon}
                        tone={item.tone.replace('Soft', '') as Orb}
                        size={32}
                    />
                    <Text
                        style={{
                            ...sf.ui,
                            fontSize: 15,
                            color: c.text,
                        }}
                    >
                        {item.title}
                    </Text>
                </Pressable>
            ))}
            <View style={{ width: space.lg - space.sm }} />
        </ScrollView>
    );
}
