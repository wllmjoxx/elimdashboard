import { router } from 'expo-router';
import { View } from 'react-native';

import {
    Band,
    Body,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
} from '@/components/ui';
import { PageTop } from '@/components/top-bar';
import { useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { space, usePalette } from '@/theme';

/**
 * Home of the Pelayanan portal: the person's teams.
 */
export default function ServiceHomeScreen() {
    const c = usePalette();
    const { user } = useSession();
    const home = useServiceHome();
    const data = home.data;

    return (
        <Screen
            top
            refreshing={home.isRefetching}
            onRefresh={() => void home.refetch()}
        >
            <PageTop title="Beranda" />
            <Band>
                <Label>Pelayanan</Label>
                <Heading color={c.bandText}>
                    Siap melayani, {user?.name.split(' ')[0]}!
                </Heading>
                <Body muted>
                    Tim Anda, jadwal tugas, dan absensi ada di sini.
                </Body>
            </Band>
            {home.isPending ? <Loading /> : null}
            {home.isError ? (
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            ) : null}
            {data && data.pendingRoles > 0 ? (
                <Notice>
                    {data.pendingRoles} akses lanjutan menunggu persetujuan
                    Anda.
                </Notice>
            ) : null}
            {data && data.teams.length === 0 ? (
                <Empty>Anda belum tercatat di tim mana pun.</Empty>
            ) : null}
            {data && data.teams.length > 0 ? (
                <MenuList title="Tim saya" inset={space.lg}>
                    {data.teams.map((team) => (
                        <MenuItem
                            key={team.id}
                            eyebrow={team.division ?? undefined}
                            eyebrowColor={c.gold}
                            title={team.name}
                            detail={[
                                team.position ?? 'Anggota',
                                `${team.memberCount} orang`,
                                team.pendingRoles > 0
                                    ? `${team.pendingRoles} akses menunggu`
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                            onPress={() => router.push(`/tim/${team.id}`)}
                        />
                    ))}
                </MenuList>
            ) : null}
            {data?.teams.some((team) => team.abilities.includes('kpi')) ? (
                <MenuList title="Pimpinan">
                    <MenuItem
                        icon="stats-chart"
                        tone="iris"
                        title="Dasbor Pimpinan"
                        detail="Laporan KPI, tukar jadwal, dan izin yang menunggu."
                        onPress={() => router.push('/dasbor')}
                    />
                </MenuList>
            ) : null}
        </Screen>
    );
}
