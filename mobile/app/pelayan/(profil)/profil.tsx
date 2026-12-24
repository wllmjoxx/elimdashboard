import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
    PageTop,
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
            <Heading>{s.name}</Heading>
            <Body muted>
                {s.servingSince
                    ? `Melayani sejak ${date(s.servingSince)}`
                    : 'Profil pelayan'}
            </Body>

            {s.headOf.length > 0 ? (
                <Body>Kepala Bidang: {s.headOf.join(', ')}</Body>
            ) : null}
            {s.teams.map((team) => (
                <Panel
                    key={team.id}
                    onPress={() => router.push(`/tim/${team.id}`)}
                >
                    <Label color={c.gold}>
                        {team.level}
                        {team.role ? ` · ${team.role}` : ''}
                    </Label>
                    <Heading size={18}>{team.name}</Heading>
                    <Body muted size={13}>
                        Bergabung {date(team.joinedAt)}
                        {team.tenure ? ` · ${team.tenure}` : ''}
                    </Body>
                </Panel>
            ))}

            <Panel>
                <Label>Data pribadi</Label>
                {rows.map(([label, value]) => (
                    <View
                        key={label}
                        style={{ gap: 2, marginBottom: space.xs }}
                    >
                        <Body muted size={12}>
                            {label}
                        </Body>
                        <Body>{value || '-'}</Body>
                    </View>
                ))}
                <Body muted size={12}>
                    Ubah data pribadi lewat Profil Saya di akses Jemaat.
                </Body>
            </Panel>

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
