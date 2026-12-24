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
    Notice,
    Panel,
    Screen,
    SectionTitle,
    PageTop,
} from '@/components/ui';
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
            <PageTop title="Beranda" subtitle="Pelayanan" close />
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
                <SectionTitle>Tim saya</SectionTitle>
            ) : null}
            {data?.teams.map((team) => (
                <Panel
                    key={team.id}
                    onPress={() => router.push(`/tim/${team.id}`)}
                >
                    {team.division ? (
                        <Label color={c.gold}>{team.division}</Label>
                    ) : null}
                    <Heading size={20}>{team.name}</Heading>
                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            gap: space.sm,
                        }}
                    >
                        <Body size={13}>{team.position ?? '-'}</Body>
                        <Body muted size={13}>
                            · {team.memberCount} orang
                        </Body>
                        {team.pendingRoles > 0 ? (
                            <Body size={13}>
                                · {team.pendingRoles} akses menunggu
                            </Body>
                        ) : null}
                    </View>
                </Panel>
            ))}
            {data?.teams.some((team) => team.abilities.includes('kpi')) ? (
                <Panel tone="flame" onPress={() => router.push('/dasbor')}>
                    <Label>Dasbor Pimpinan</Label>
                    <Body muted>
                        Laporan KPI, tukar jadwal, dan izin yang menunggu.
                    </Body>
                </Panel>
            ) : null}
        </Screen>
    );
}
