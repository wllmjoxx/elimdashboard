import { router } from 'expo-router';

import { TileGrid } from '@/components/staff';
import { Body, Screen, TopBar } from '@/components/ui';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';

/** Staf tab "Administrasi": the admin screens of this group. */
export default function AdministrasiTab() {
    const { user } = useSession();
    const tiles = staffTiles(user).filter(
        (tile) => tile.group === 'administrasi',
    );

    return (
        <Screen top>
            <TopBar
                title="Administrasi"
                subtitle="Staf"
                actions={[
                    {
                        icon: 'settings-outline',
                        label: 'Pengaturan',
                        onPress: () => router.push('/pengaturan'),
                    },
                ]}
            />
            <Body muted>Data jemaat, cabang dan hak akses.</Body>
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
