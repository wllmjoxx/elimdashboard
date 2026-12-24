import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueries } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import {
    glassStyle,
    Band,
    Body,
    Heading,
    Label,
    Screen,
    SectionTitle,
    Stat,
    tap,
} from '@/components/ui';
import { kelola } from '@/lib/kelola';
import { useSession } from '@/lib/session';
import { fonts, radius, space, usePalette } from '@/theme';

type Tile = {
    key: string;
    title: string;
    hint: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
    tone: 'flameSoft' | 'skySoft' | 'irisSoft' | 'successSoft' | 'goldSoft';
    allowed: boolean;
};

type Counted = {
    statuses?: { value: string; count: number }[];
    tabs?: { value: string; count: number }[];
};

type Count = {
    key: string;
    label: string;
    tone: 'flame' | 'sky' | 'iris' | 'gold';
    href: string;
    path: string;
    pick: (d: Counted) => number;
};

const countOf = (
    list: { value: string; count: number }[] | undefined,
    value: string,
) => list?.find((item) => item.value === value)?.count ?? 0;

/** Kelola: everything an admin can manage from the phone, at a glance. */
export default function KelolaHome() {
    const c = usePalette();
    const { user } = useSession();
    const can = user?.can;

    const counts: Count[] = [
        {
            key: 'jemaat',
            label: 'Pendaftar baru',
            tone: 'gold',
            href: '/kelola/jemaat',
            path: '/jemaat?status=pending',
            pick: ((d: { statuses: { value: string; count: number }[] }) =>
                d.statuses.find((s) => s.value === 'pending')?.count ??
                0) as never,
        },
        {
            key: 'doa',
            label: 'Doa baru',
            tone: 'flame',
            href: '/kelola/doa',
            path: '/doa',
            pick: ((d: { statuses: { value: string; count: number }[] }) =>
                d.statuses.find((s) => s.value === 'new')?.count ?? 0) as never,
        },
        {
            key: 'kesaksian',
            label: 'Kesaksian',
            tone: 'iris',
            href: '/kelola/kesaksian',
            path: '/kesaksian',
            pick: ((d: { statuses: { value: string; count: number }[] }) =>
                d.statuses.find((s) => s.value === 'pending')?.count ??
                0) as never,
        },
        {
            key: 'renungan',
            label: 'Draf renungan',
            tone: 'sky',
            href: '/kelola/renungan',
            path: '/renungan',
            pick: ((d: { tabs: { value: string; count: number }[] }) =>
                d.tabs.find((t) => t.value === 'draft')?.count ?? 0) as never,
        },
    ].filter(
        (item) =>
            ({
                jemaat: can?.manageMembers,
                doa: can?.managePrayers,
                kesaksian: can?.moderateTestimonies,
                renungan: can?.manageDevotionals,
            })[item.key],
    ) as Count[];

    const results = useQueries({
        queries: counts.map((item) => ({
            queryKey: ['kelola', 'count', item.key],
            queryFn: () => kelola<Counted>(item.path),
            staleTime: 30_000,
        })),
    });
    const values = counts.map((item, i) =>
        results[i]?.data ? item.pick(results[i].data as never) : null,
    );
    const waiting = values.reduce<number>((sum, v) => sum + (v ?? 0), 0);

    const allTiles: Tile[] = [
        {
            key: 'jemaat',
            title: 'Jemaat',
            hint: 'Pendaftar & data',
            icon: 'people-outline',
            href: '/kelola/jemaat',
            tone: 'goldSoft',
            allowed: !!can?.manageMembers,
        },
        {
            key: 'doa',
            title: 'Pokok doa',
            hint: 'Minggu ini',
            icon: 'heart-outline',
            href: '/kelola/doa',
            tone: 'flameSoft',
            allowed: !!can?.managePrayers,
        },
        {
            key: 'renungan',
            title: 'Renungan',
            hint: 'Tulis & terbitkan',
            icon: 'book-outline',
            href: '/kelola/renungan',
            tone: 'skySoft',
            allowed: !!can?.manageDevotionals,
        },
        {
            key: 'kegiatan',
            title: 'Kegiatan',
            hint: 'Acara gereja',
            icon: 'calendar-outline',
            href: '/kelola/kegiatan',
            tone: 'successSoft',
            allowed: !!can?.manageEvents,
        },
        {
            key: 'pengumuman',
            title: 'Pengumuman',
            hint: 'Kabar terbaru',
            icon: 'megaphone-outline',
            href: '/kelola/pengumuman',
            tone: 'goldSoft',
            allowed: !!can?.manageAnnouncements,
        },
        {
            key: 'kesaksian',
            title: 'Kesaksian',
            hint: 'Cek kiriman',
            icon: 'chatbubble-ellipses-outline',
            href: '/kelola/kesaksian',
            tone: 'irisSoft',
            allowed: !!can?.moderateTestimonies,
        },
        {
            key: 'galeri',
            title: 'Galeri',
            hint: 'Album & foto',
            icon: 'images-outline',
            href: '/kelola/galeri',
            tone: 'skySoft',
            allowed: !!can?.manageGallery,
        },
        {
            key: 'tim',
            title: 'Tim & bidang',
            hint: 'Atur tim pelayanan',
            icon: 'people-circle-outline',
            href: '/kelola/tim',
            tone: 'successSoft',
            allowed: !!can?.manageTeams,
        },
        {
            key: 'lokasi',
            title: 'Lokasi absen',
            hint: 'Titik & jaringan',
            icon: 'location-outline',
            href: '/kelola/lokasi-absen',
            tone: 'flameSoft',
            allowed: !!can?.manageSites,
        },
        {
            key: 'landing',
            title: 'Landing page',
            hint: 'Tampilan beranda',
            icon: 'globe-outline',
            href: '/kelola/landing',
            tone: 'skySoft',
            allowed: !!can?.manageLanding,
        },
        {
            key: 'cabang',
            title: 'Cabang & akses',
            hint: 'Logo & hak akses',
            icon: 'business-outline',
            href: '/kelola/cabang',
            tone: 'irisSoft',
            allowed: !!can?.viewCore,
        },
    ];
    const tiles = allTiles.filter((t) => t.allowed);

    const first = user?.name.split(' ')[0] ?? '';

    return (
        <Screen
            refreshing={results.some((r) => r.isRefetching)}
            onRefresh={() => results.forEach((r) => void r.refetch())}
        >
            <Stack.Screen options={{ title: 'Kelola' }} />
            <Band>
                <Label>Kelola</Label>
                <Heading size={24}>Halo, {first}!</Heading>
                <Body muted>
                    {waiting > 0
                        ? `Ada ${waiting} hal yang nunggu kamu.`
                        : 'Semua beres. Mantap!'}
                </Body>
            </Band>

            {counts.length > 0 ? (
                <View
                    style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: space.md,
                    }}
                >
                    {counts.map((item, i) => (
                        <View
                            key={item.key}
                            style={{ width: '47.5%', flexDirection: 'row' }}
                        >
                            <Stat
                                value={values[i] ?? '–'}
                                label={item.label}
                                tone={item.tone}
                                onPress={() => router.push(item.href as never)}
                            />
                        </View>
                    ))}
                </View>
            ) : null}

            <SectionTitle>Semua menu</SectionTitle>
            <View
                style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: space.md,
                }}
            >
                {tiles.map((tile) => (
                    <Pressable
                        key={tile.key}
                        accessibilityRole="button"
                        accessibilityLabel={tile.title}
                        onPress={() => {
                            tap();
                            router.push(tile.href as never);
                        }}
                        style={({ pressed }) => ({
                            width: '47.5%',
                            ...glassStyle(c, true),
                            borderRadius: radius.card,
                            padding: space.lg,
                            gap: space.md,
                            transform: [{ scale: pressed ? 0.97 : 1 }],
                        })}
                    >
                        <View
                            style={{
                                width: 46,
                                height: 46,
                                borderRadius: 16,
                                backgroundColor: c[tile.tone],
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Ionicons
                                name={tile.icon}
                                size={22}
                                color={c.text}
                            />
                        </View>
                        <View style={{ gap: 2 }}>
                            <Text
                                style={{
                                    fontFamily: fonts.display,
                                    fontSize: 16,
                                    color: c.text,
                                }}
                            >
                                {tile.title}
                            </Text>
                            <Text
                                style={{
                                    fontFamily: fonts.body,
                                    fontSize: 13,
                                    color: c.muted,
                                }}
                            >
                                {tile.hint}
                            </Text>
                        </View>
                    </Pressable>
                ))}
            </View>
        </Screen>
    );
}
