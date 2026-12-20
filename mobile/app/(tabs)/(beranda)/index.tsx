import { useQuery } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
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
} from '@/components/ui';
import { api } from '@/lib/api';
import type { Home } from '@/lib/types';
import { space, usePalette } from '@/theme';

export default function HomeScreen() {
    const c = usePalette();
    const home = useQuery({
        queryKey: ['home'],
        queryFn: () => api<Home>('/home'),
        staleTime: 30_000,
    });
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

            {data ? (
                <>
                    {data.live.is_live ? (
                        <Band>
                            <Label color={c.cross}>● Live sekarang</Label>
                            <Heading color={c.bandText} size={22}>
                                {data.live.title ?? 'Ibadah sedang berlangsung'}
                            </Heading>
                            {data.live.embed_url ? (
                                <View
                                    style={{
                                        aspectRatio: 16 / 9,
                                        backgroundColor: '#000',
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
                                        color: c.bandText,
                                        opacity: 0.85,
                                        fontStyle: 'italic',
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
                                <Panel key={group.category}>
                                    <Label color={c.gold}>{group.label}</Label>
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
                                <Panel key={item.id}>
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

                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Galeri"
                                variant="outline"
                                onPress={() => router.push('/galeri')}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Tentang"
                                variant="outline"
                                onPress={() => router.push('/halaman/about')}
                            />
                        </View>
                    </View>

                    {data.contact ? (
                        <Panel>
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
    const c = usePalette();

    return (
        <View style={{ gap: space.sm }}>
            <View
                style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'flex-end',
                }}
            >
                <Heading size={20}>{title}</Heading>
                {more ? (
                    <Text
                        onPress={more}
                        style={{ color: c.flame, fontWeight: '700' }}
                    >
                        Lihat semua
                    </Text>
                ) : null}
            </View>
            {children}
        </View>
    );
}
