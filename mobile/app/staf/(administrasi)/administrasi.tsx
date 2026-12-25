import { TileGrid } from '@/components/staff';
import { PageTop } from '@/components/top-bar';
import { Screen } from '@/components/ui';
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
            <PageTop title="Administrasi" />
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
