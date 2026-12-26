import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, Text, View } from 'react-native';

import { sf, space, usePalette } from '@/theme';

import { tap } from './tap';
import { Avatar, Pill } from './ui';

/** Where separators of a list of people start: under the name. */
export const PERSON_INSET = space.lg + 42 + space.md;

/** One person in a MenuList: who, one line below, and what they are. */
export function PersonRow({
    name,
    detail,
    detailTone = 'muted',
    badge,
    highlight,
    onPress,
}: {
    name: string;
    detail?: string;
    detailTone?: 'muted' | 'warn';
    badge?: string;
    /** Those who lead stand out from Anggota. */
    highlight?: boolean;
    onPress?: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={[name, badge, detail]
                .filter(Boolean)
                .join(', ')}
            disabled={!onPress}
            onPress={() => {
                tap();
                onPress?.();
            }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                minHeight: 68,
                paddingHorizontal: space.lg,
                paddingVertical: space.md - 2,
                backgroundColor: pressed ? c.pressed : 'transparent',
            })}
        >
            <Avatar name={name} size={42} />
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                <Text
                    numberOfLines={1}
                    style={{
                        ...sf.uiBold,
                        fontSize: 16,
                        letterSpacing: -0.2,
                        color: c.text,
                    }}
                >
                    {name}
                </Text>
                {detail ? (
                    <Text
                        numberOfLines={1}
                        style={{
                            ...sf.body,
                            fontSize: 13,
                            color: detailTone === 'warn' ? c.gold : c.muted,
                        }}
                    >
                        {detail}
                    </Text>
                ) : null}
            </View>
            {badge ? (
                <View style={{ alignSelf: 'center' }}>
                    <Pill tone={highlight ? 'flame' : 'muted'}>{badge}</Pill>
                </View>
            ) : null}
            {onPress ? (
                <Ionicons name="chevron-forward" size={17} color={c.tertiary} />
            ) : null}
        </Pressable>
    );
}
