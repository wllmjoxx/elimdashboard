import Ionicons from '@expo/vector-icons/Ionicons';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { sf, space, usePalette } from '@/theme';

import { tap } from './tap';

export type Step = {
    title: string;
    detail: string;
    done: boolean;
    /** Not its turn yet. */
    locked?: boolean;
    busy?: boolean;
    onPress?: () => void;
};

/** Things to do in order; the first one not done stands out. */
export function Steps({ steps }: { steps: Step[] }) {
    const c = usePalette();
    const next = steps.findIndex((step) => !step.done && !step.locked);

    return (
        <View
            style={{
                borderRadius: 22,
                overflow: 'hidden',
                backgroundColor: c.card,
            }}
        >
            {steps.map((step, index) => {
                const current = index === next;

                return (
                    <Pressable
                        key={step.title}
                        accessibilityRole="button"
                        accessibilityState={{
                            disabled: step.locked || !step.onPress,
                            checked: step.done,
                        }}
                        disabled={step.locked || step.busy || !step.onPress}
                        onPress={() => {
                            tap();
                            step.onPress?.();
                        }}
                        style={({ pressed }) => ({
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.md + 2,
                            paddingHorizontal: space.lg,
                            backgroundColor: pressed
                                ? c.pressed
                                : 'transparent',
                        })}
                    >
                        <View
                            style={{
                                width: 30,
                                height: 30,
                                borderRadius: 15,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor:
                                    step.done || current ? c.flame : c.fill,
                            }}
                        >
                            {step.done ? (
                                <Ionicons
                                    name="checkmark"
                                    size={18}
                                    color={c.onFlame}
                                />
                            ) : (
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 15,
                                        color: current ? c.onFlame : c.muted,
                                    }}
                                >
                                    {index + 1}
                                </Text>
                            )}
                        </View>
                        <View
                            style={{
                                flex: 1,
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: space.sm,
                                minHeight: 68,
                                paddingVertical: space.md,
                                borderTopWidth: index
                                    ? StyleSheet.hairlineWidth
                                    : 0,
                                borderTopColor: c.border,
                            }}
                        >
                            <View style={{ flex: 1, gap: 2 }}>
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 16,
                                        lineHeight: 21,
                                        letterSpacing: -0.3,
                                        color: step.locked ? c.muted : c.text,
                                    }}
                                >
                                    {step.title}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.body,
                                        fontSize: 14,
                                        lineHeight: 19,
                                        color: c.muted,
                                    }}
                                >
                                    {step.detail}
                                </Text>
                            </View>
                            {step.busy ? (
                                <ActivityIndicator color={c.muted} />
                            ) : step.locked || !step.onPress ? null : (
                                <Ionicons
                                    name="chevron-forward"
                                    size={17}
                                    color={c.tertiary}
                                />
                            )}
                        </View>
                    </Pressable>
                );
            })}
        </View>
    );
}

/** − 2 + */
export function Stepper({
    value,
    label,
    onChange,
    max = 20,
}: {
    value: number;
    label: string;
    onChange: (value: number) => void;
    max?: number;
}) {
    const c = usePalette();
    const button = (step: 1 | -1) => {
        const off = step < 0 ? value <= 0 : value >= max;

        return (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${step < 0 ? 'Kurangi' : 'Tambah'} ${label}`}
                disabled={off}
                hitSlop={6}
                onPress={() => {
                    tap();
                    onChange(value + step);
                }}
                style={({ pressed }) => ({
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: off ? 0.35 : pressed ? 0.6 : 1,
                    backgroundColor: c.fill,
                })}
            >
                <Ionicons
                    name={step < 0 ? 'remove' : 'add'}
                    size={18}
                    color={c.text}
                />
            </Pressable>
        );
    };

    return (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {button(-1)}
            <Text
                accessibilityLabel={`${label}: ${value} orang`}
                style={{
                    width: 34,
                    textAlign: 'center',
                    ...sf.uiBold,
                    fontSize: 17,
                    fontVariant: ['tabular-nums'],
                    color: value ? c.text : c.tertiary,
                }}
            >
                {value}
            </Text>
            {button(1)}
        </View>
    );
}
