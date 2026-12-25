import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { usePortal } from '@/lib/portal';
import type { Portal } from '@/lib/types';
import { sf, space, usePalette } from '@/theme';

import { Sheet } from './sheet';
import { tap } from './tap';

export const portalIcon: Record<Portal['key'], keyof typeof Ionicons.glyphMap> =
    {
        jemaat: 'home',
        pelayanan: 'hand-left',
        staf: 'grid',
    };

/** Card for one access: icon, name, what is in it. */
export function AccessCard({
    portal,
    active,
    onPress,
}: {
    portal: Portal;
    active: boolean;
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`Buka akses ${portal.title}`}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.lg,
                padding: space.lg,
                borderRadius: 22,
                backgroundColor: pressed ? c.pressed : c.card,
                borderWidth: 1.5,
                borderColor: active ? c.flame : 'transparent',
            })}
        >
            <View
                style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: active ? c.flame : c.fill,
                }}
            >
                <Ionicons
                    name={portalIcon[portal.key]}
                    size={23}
                    color={active ? c.onFlame : c.text}
                />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
                <Text
                    style={{
                        ...sf.uiBold,
                        fontSize: 17,
                        letterSpacing: -0.3,
                        color: c.text,
                    }}
                >
                    {portal.title}
                </Text>
                <Text
                    style={{
                        ...sf.body,
                        fontSize: 14,
                        lineHeight: 19,
                        color: c.muted,
                    }}
                >
                    {portal.description}
                </Text>
            </View>
            <Ionicons
                name={active ? 'checkmark-circle' : 'chevron-forward'}
                size={active ? 24 : 18}
                color={active ? c.flame : c.tertiary}
            />
        </Pressable>
    );
}

/** Pop-up to move to another access without signing in again. */
export function AccessSheet({
    open,
    portals,
    current,
    onClose,
}: {
    open: boolean;
    portals: Portal[];
    current: Portal['key'];
    onClose: () => void;
}) {
    const { choose } = usePortal();

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Ganti akses"
            detail="Pindah tanpa perlu masuk ulang."
        >
            <View style={{ gap: space.md }}>
                {portals.map((portal) => (
                    <AccessCard
                        key={portal.key}
                        portal={portal}
                        active={portal.key === current}
                        onPress={() => {
                            onClose();
                            if (portal.key !== current) void choose(portal.key);
                        }}
                    />
                ))}
            </View>
        </Sheet>
    );
}
