import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Heading,
    InfoRow,
    Loading,
    MenuItem,
    MenuList,
    PageTop,
    Panel,
    Screen,
} from '@/components/ui';
import { api } from '@/lib/api';
import { usePortal, useServiceHome } from '@/lib/portal';
import type { Servant } from '@/lib/types';
import { space, usePalette } from '@/theme';

const date = (value: string | null) =>
    value
        ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
          })
        : '-';

/**
 * Profil Pelayan: personal data and how long the person has served.
 */
export default function ServantProfileScreen() {
    const c = usePalette();
    const { choose } = usePortal();
    const home = useServiceHome();
    const query = useQuery({
        queryKey: ['servant'],
        queryFn: () => api<{ servant: Servant }>('/pelayanan/profil'),
    });

    if (query.isPending) return <Loading />;
    if (!query.data)
        return (
            <Screen top>
                <PageTop title="Profil pelayan" subtitle="Pelayanan" close />
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const s = query.data.servant;
    const rows: [string, string | null][] = [
        ['Nama panggilan', s.nickname],
        ['Email', s.email],
        ['Nomor HP/WA', s.phone],
        ['Cabang', s.church],
        ['Tanggal lahir', s.birthDate ? date(s.birthDate) : null],
        ['Jenis kelamin', s.gender],
        ['Status keanggotaan', s.membership],
        ['Baptis', s.baptized ? 'Sudah dibaptis' : 'Belum'],
        ['Alamat', s.address],
    ];

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <PageTop title="Profil pelayan" subtitle="Pelayanan" close />
            <Panel>
                <Heading size={22}>{s.name}</Heading>
                <Body muted size={15}>
                    {s.servingSince
                        ? `Melayani sejak ${date(s.servingSince)}`
                        : 'Profil pelayan'}
                </Body>
                {s.headOf.length > 0 ? (
                    <Body size={15}>Kepala Bidang: {s.headOf.join(', ')}</Body>
                ) : null}
            </Panel>

            {s.teams.length > 0 ? (
                <MenuList title="Tim" inset={space.lg}>
                    {s.teams.map((team) => (
                        <MenuItem
                            key={team.id}
                            eyebrow={`${team.level}${team.role ? ` · ${team.role}` : ''}`}
                            eyebrowColor={c.gold}
                            title={team.name}
                            detail={`Bergabung ${date(team.joinedAt)}${team.tenure ? ` · ${team.tenure}` : ''}`}
                            onPress={() => router.push(`/tim/${team.id}`)}
                        />
                    ))}
                </MenuList>
            ) : null}

            <MenuList
                title="Data pribadi"
                inset={space.lg}
                footer="Ubah data pribadi lewat Profil Saya di akses Jemaat."
            >
                {rows.map(([label, value]) => (
                    <InfoRow
                        key={label}
                        label={label}
                        value={value}
                        stacked={label === 'Alamat'}
                    />
                ))}
            </MenuList>

            {(home.data?.portals.length ?? 0) > 1 ? (
                <Button
                    title="Ganti akses"
                    variant="outline"
                    onPress={() => router.push('/akses')}
                />
            ) : null}
            <Button
                title="Buka akses Jemaat"
                variant="outline"
                onPress={() => void choose('jemaat')}
            />
        </Screen>
    );
}
