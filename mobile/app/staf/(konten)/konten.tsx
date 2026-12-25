import { TileGrid } from '@/components/staff';
import { PageTop } from '@/components/top-bar';
import { Screen } from '@/components/ui';
import { staffTiles } from '@/lib/staff-menu';
import { useSession } from '@/lib/session';

/** Staf tab "Konten": the admin screens of this group. */
export default function KontenTab() {
    const { user } = useSession();
    const tiles = staffTiles(user).filter((tile) => tile.group === 'konten');

    return (
        <Screen top>
            <PageTop title="Konten" />
            <TileGrid tiles={tiles} />
        </Screen>
    );
}
