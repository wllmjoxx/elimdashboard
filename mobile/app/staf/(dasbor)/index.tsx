import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { TileGrid } from '@/components/staff';
import {
    Band,
    Body,
    Heading,
    Label,
    Screen,
    SectionTitle,
    Stat,
    TopBar,
} from '@/components/ui';
import { kelola } from '@/lib/kelola';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';
import { space } from '@/theme';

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

/**
 * Staf mode's first tab: a greeting on the ember band, what waits for a
 * decision, and shortcuts to the admin screens.
 */
export default function StaffDashboard() {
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

    const first = user?.name.split(' ')[0] ?? '';
    const shortcuts = staffTiles(user).slice(0, 4);

    return (
        <Screen
            top
            refreshing={results.some((r) => r.isRefetching)}
            onRefresh={() => results.forEach((r) => void r.refetch())}
        >
            <TopBar
                actions={[
                    {
                        icon: 'settings-outline',
                        label: 'Pengaturan',
                        onPress: () => router.push('/pengaturan'),
                    },
                ]}
            />
            <Band>
                <Label>Dasbor staf</Label>
                <Heading size={30}>Halo, {first}!</Heading>
                <Body muted>
                    {waiting > 0
                        ? `Ada ${waiting} hal yang menunggu tindakan Anda.`
                        : 'Semua beres. Tidak ada yang menunggu.'}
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
                            style={{ width: '47.8%', flexDirection: 'row' }}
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

            {shortcuts.length > 0 ? (
                <>
                    <SectionTitle>Pintasan</SectionTitle>
                    <TileGrid tiles={shortcuts} />
                </>
            ) : null}
        </Screen>
    );
}

