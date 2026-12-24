import { router } from 'expo-router';

import { TileGrid } from '@/components/staff';
import { Body, Screen, TopBar } from '@/components/ui';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';

/** Staf tab "Konten": the admin screens of this group. */
export default function KontenTab() {
    const { user } = useSession();
    const tiles = staffTiles(user).filter((tile) => tile.group === 'konten');

    return (
        <Screen top>
            <TopBar
                title="Konten"
                subtitle="Staf"
                actions={[
                    {
                        icon: 'settings-outline',
                        label: 'Pengaturan',
                        onPress: () => router.push('/pengaturan'),
                    },
                ]}
            />
            <Body muted>Renungan, pengumuman, kegiatan dan galeri.</Body>
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
