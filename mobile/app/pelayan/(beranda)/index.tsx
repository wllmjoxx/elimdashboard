import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';

import {
    Empty,
    ErrorState,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
    SectionTitle,
} from '@/components/ui';
import { PageTop } from '@/components/top-bar';
import { DutyCard } from '@/components/duty-card';
import { api } from '@/lib/api';
import { useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import type { MySchedule } from '@/lib/types';

/**
 * Home of the Pelayanan portal: the person's teams.
 */
export default function ServiceHomeScreen() {
    const { user } = useSession();
    const home = useServiceHome();
    const data = home.data;

    return (
        <Screen
            top
            refreshing={home.isRefetching}
            onRefresh={() => void home.refetch()}
        >
            <PageTop title={`Halo, ${user?.name.split(' ')[0] ?? ''}`} />
            {home.isPending ? <Loading /> : null}
            {home.isError ? (
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            ) : null}
            <NextDuty />
            {data && data.pendingRoles > 0 ? (
                <Notice>
                    {data.pendingRoles} akses lanjutan menunggu persetujuan
                    Anda.
                </Notice>
            ) : null}
            {data && data.teams.length === 0 ? (
                <Empty icon="people-outline">Belum masuk tim mana pun</Empty>
            ) : null}
            {data && data.teams.length > 0 ? (
                <MenuList title="Tim saya">
                    {data.teams.map((team) => (
                        <MenuItem
                            key={team.id}
                            icon="people-outline"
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
                        icon="stats-chart-outline"
                        title="Dasbor pimpinan"
                        detail="KPI, switch schedule, dan izin"
                        onPress={() => router.push('/dasbor')}
                    />
                </MenuList>
            ) : null}
        </Screen>
    );
}

/** The nearest duty, so it is the first thing seen. */
function NextDuty() {
    const schedule = useQuery({
        queryKey: ['my-schedule'],
        queryFn: () => api<MySchedule>('/pelayanan/jadwal'),
        staleTime: 0,
    });
    const duty = schedule.data?.duties[0];

    if (!duty) return null;

    return (
        <>
            <SectionTitle
                action="Semua jadwal"
                onAction={() => router.push('/pelayan/jadwal')}
            >
                Tugas berikutnya
            </SectionTitle>
            <DutyCard
                dateLabel={duty.dateLabel}
                title={duty.position}
                detail={`${duty.team} · harus tiba ${duty.arriveBy.replace(':', '.')}`}
                onPress={() => router.push('/pelayan/jadwal')}
            />
        </>
    );
}
