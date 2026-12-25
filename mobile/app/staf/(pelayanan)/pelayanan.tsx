import { TileGrid } from '@/components/staff';
import { PageTop } from '@/components/top-bar';
import { Screen } from '@/components/ui';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';

/** Staf tab "Pelayanan": the admin screens of this group. */
export default function PelayananTab() {
    const { user } = useSession();
    const tiles = staffTiles(user).filter((tile) => tile.group === 'pelayanan');

    return (
        <Screen top>
            <PageTop title="Pelayanan" />
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
