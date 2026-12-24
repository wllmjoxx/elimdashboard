import { router } from 'expo-router';

import type { StaffTile } from '@/lib/staff-menu';

import { Empty, MenuItem, MenuList } from './ui';

/** Admin screens as an iOS settings list: icon square, title, hint. */
export function TileGrid({
    tiles,
    title,
}: {
    tiles: StaffTile[];
    title?: string;
}) {
    if (tiles.length === 0) {
        return <Empty>Belum ada menu untuk peran Anda di bagian ini.</Empty>;
    }

    return (
        <MenuList title={title}>
            {tiles.map((tile) => (
                <MenuItem
                    key={tile.key}
                    icon={tile.icon}
                    tone={tile.tone}
                    title={tile.title}
                    detail={tile.hint}
                    onPress={() => router.push(tile.href as never)}
                />
            ))}
        </MenuList>
    );
}
