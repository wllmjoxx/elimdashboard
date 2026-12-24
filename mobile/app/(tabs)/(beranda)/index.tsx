import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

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
import { api } from '@/lib/api';
import type { Home } from '@/lib/types';
import { useSession } from '@/lib/session';
import { fonts, type Palette, radius, space, usePalette } from '@/theme';

export default function HomeScreen() {
    const c = usePalette();
    const home = useQuery({
        queryKey: ['home'],
        queryFn: () => api<Home>('/home'),
        staleTime: 30_000,
    });
    const { user } = useSession();
    const data = home.data;
    const slide = data?.hero.slides[0];

    return (
        <Screen
            refreshing={home.isRefetching}
            onRefresh={() => void home.refetch()}
        >
            {home.isPending ? <Loading /> : null}
            {home.isError ? (
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            ) : null}

            <Greeting c={c} name={user?.name ?? null} />

            {data ? (
                <>
                    {data.live.is_live ? (
                        <Band>
                            <Label>● Live sekarang</Label>
                            <Heading color={c.bandText} size={22}>
                                {data.live.title ?? 'Ibadah sedang berlangsung'}
                            </Heading>
                            {data.live.embed_url ? (
                                <View
                                    style={{
                                        aspectRatio: 16 / 9,
                                        backgroundColor: '#000',
                                        borderRadius: radius.field,
                                        overflow: 'hidden',
                                    }}
                                >
                                    <WebView
                                        source={{ uri: data.live.embed_url }}
                                        allowsInlineMediaPlayback
                                        mediaPlaybackRequiresUserAction={false}
                                        allowsFullscreenVideo
                                    />
                                </View>
                            ) : null}
                            {data.live.url ? (
                                <Button
                                    title="Tonton live"
                                    onPress={() =>
                                        void Linking.openURL(data.live.url!)
                                    }
                                />
                            ) : null}
                        </Band>
                    ) : (
                        <Band>
                            <Label>
                                {slide?.eyebrow ??
                                    data.hero.headline ??
                                    'Selamat datang'}
                            </Label>
                            <Heading color={c.bandText}>
                                {slide?.title ??
                                    data.hero.subheadline ??
                                    'GGP Elim Ciputat'}
                            </Heading>
                            {slide?.verse ? (
                                <Text
                                    style={{
                                        fontFamily: fonts.body,
                                        color: c.bandText,
                                        opacity: 0.9,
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
                        </Band>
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
                            {data.schedule.map((group) => (
                                <Panel key={group.category} tone="sky">
                                    <Label color={c.sky}>{group.label}</Label>
                                    {group.items.map((item) => (
                                        <View
                                            key={item.id}
                                            style={{
                                                flexDirection: 'row',
                                                justifyContent: 'space-between',
                                                gap: space.md,
                                            }}
                                        >
                                            <Body>{item.name}</Body>
                                            <Body muted>
                                                {item.day} · {item.time}
                                            </Body>
                                        </View>
                                    ))}
                                </Panel>
                            ))}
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

/** Top card: who is signed in, like a profile chip, with today's date. */
function Greeting({ c, name }: { c: Palette; name: string | null }) {
    const first = name?.split(' ')[0];
    const today = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
    });

    return (
        <Panel
            tone="gold"
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
            }}
            onPress={name ? undefined : () => router.push('/masuk')}
        >
            <View
                style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: c.flame,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                {first ? (
                    <Text
                        style={{
                            fontFamily: fonts.black,
                            fontSize: 20,
                            color: c.onFlame,
                        }}
                    >
                        {first.charAt(0).toUpperCase()}
                    </Text>
                ) : (
                    <Ionicons name="flame" size={24} color={c.onFlame} />
                )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
                <Text
                    style={{
                        fontFamily: fonts.display,
                        fontSize: 18,
                        color: c.text,
                    }}
                >
                    {first ? `Shalom, ${first}!` : 'Shalom!'}
                </Text>
                <Text
                    style={{
                        fontFamily: fonts.body,
                        fontSize: 14,
                        color: c.muted,
                    }}
                >
                    {name ? today : 'Masuk untuk fitur lengkap'}
                </Text>
            </View>
            <Ionicons
                name={name ? 'sunny-outline' : 'log-in-outline'}
                size={22}
                color={c.gold}
            />
        </Panel>
    );
}

const quick: {
    title: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
    tone: 'flameSoft' | 'skySoft' | 'irisSoft' | 'successSoft';
}[] = [
    {
        title: 'Pengumuman',
        icon: 'megaphone-outline',
        href: '/pengumuman',
        tone: 'flameSoft',
    },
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
];

/** Round shortcut tiles to the other pages. */
function QuickMenu({ c }: { c: Palette }) {
    return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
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
                        alignItems: 'center',
                        gap: space.sm,
                        width: '24%',
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                    })}
                >
                    <View
                        style={{
                            width: 60,
                            height: 60,
                            borderRadius: 20,
                            backgroundColor: c[item.tone],
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons name={item.icon} size={26} color={c.text} />
                    </View>
                    <Text
                        numberOfLines={1}
                        style={{
                            fontFamily: fonts.uiBold,
                            fontSize: 11,
                            color: c.text,
                        }}
                    >
                        {item.title}
                    </Text>
                </Pressable>
            ))}
        </View>
    );
}
