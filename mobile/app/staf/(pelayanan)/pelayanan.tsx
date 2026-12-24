import { router } from 'expo-router';

import { TileGrid } from '@/components/staff';
import { Body, Screen, TopBar } from '@/components/ui';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';

/** Staf tab "Pelayanan": the admin screens of this group. */
export default function PelayananTab() {
    const { user } = useSession();
    const tiles = staffTiles(user).filter((tile) => tile.group === 'pelayanan');

    return (
        <Screen top>
            <TopBar
                title="Pelayanan"
                subtitle="Staf"
                actions={[
                    {
                        icon: 'settings-outline',
                        label: 'Pengaturan',
                        onPress: () => router.push('/pengaturan'),
                    },
                ]}
            />
            <Body muted>Tim, jadwal, absensi dan pokok doa.</Body>
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
