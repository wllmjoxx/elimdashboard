import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Text, View } from 'react-native';

import type { StaffTile } from '@/lib/staff-menu';
import { fonts, radius, space, usePalette } from '@/theme';

import { Empty, Glass, IconOrb } from './ui';

/** Two-column grid of admin screens: soft icon, title and a short hint. */
export function TileGrid({ tiles }: { tiles: StaffTile[] }) {
    const c = usePalette();

    if (tiles.length === 0) {
        return <Empty>Belum ada menu untuk peran Anda di bagian ini.</Empty>;
    }

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {tiles.map((tile) => (
                <Glass
                    key={tile.key}
                    label={tile.title}
                    onPress={() => router.push(tile.href as never)}
                    style={{
                        width: '47.8%',
                        padding: space.lg,
                        gap: space.lg,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                        }}
                    >
                        <IconOrb icon={tile.icon} tone={tile.tone} />
                        <Ionicons
                            name="arrow-forward"
                            size={22}
                            color={c.text}
                        />
                    </View>
                    <View style={{ gap: 2 }}>
                        <Text
                            style={{
                                fontFamily: fonts.display,
                                fontSize: 17,
                                letterSpacing: -0.4,
                                color: c.text,
                            }}
                        >
                            {tile.title}
                        </Text>
                        <Text
                            style={{
                                fontFamily: fonts.body,
                                fontSize: 13,
                                color: c.muted,
                            }}
                        >
                            {tile.hint}
                        </Text>
                    </View>
                </Glass>
            ))}
        </View>
    );
}
