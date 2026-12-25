import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, TextInput, View } from 'react-native';

import { sf, space, usePalette } from '@/theme';

/**
 * Six boxes for a code, like a bank's app. It is one invisible field over
 * the boxes, so pasting, the code offered from a message, and deleting one
 * digit per press all work as in any other field.
 */
export function CodeField({
    label,
    value,
    onChange,
    onFull,
    error,
    length = 6,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    /** Called with the code once every box is filled. */
    onFull?: (value: string) => void;
    error?: string;
    length?: number;
}) {
    const c = usePalette();
    const input = useRef<ComponentRef<typeof TextInput>>(null);
    const [focused, setFocused] = useState(false);
    const at = Math.min(value.length, length - 1);

    return (
        <View style={{ gap: space.sm }}>
            <Text style={{ ...sf.uiBold, fontSize: 14, color: c.text }}>
                {label}
            </Text>
            <Pressable
                accessible={false}
                onPress={() => input.current?.focus()}
                style={{ flexDirection: 'row', gap: space.sm }}
            >
                {Array.from({ length }, (_, index) => {
                    const digit = value[index];
                    const active = focused && index === at;

                    return (
                        <View
                            key={index}
                            style={{
                                flex: 1,
                                height: 58,
                                borderRadius: 14,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: c.fill,
                                borderWidth: 1.5,
                                borderColor: error
                                    ? c.cross
                                    : active
                                      ? c.flame
                                      : 'transparent',
                            }}
                        >
                            {digit ? (
                                <Text
                                    style={{
                                        ...sf.display,
                                        fontSize: 26,
                                        lineHeight: 32,
                                        color: c.text,
                                    }}
                                >
                                    {digit}
                                </Text>
                            ) : active ? (
                                <Caret color={c.flame} />
                            ) : null}
                        </View>
                    );
                })}
                <TextInput
                    ref={input}
                    autoFocus
                    accessibilityLabel={label}
                    value={value}
                    onChangeText={(text) => {
                        const next = text.replace(/\D/g, '').slice(0, length);
                        if (next === value) return;
                        onChange(next);
                        if (next.length === length) onFull?.(next);
                    }}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    // The next digit always goes to the first empty box.
                    selection={{ start: value.length, end: value.length }}
                    caretHidden
                    contextMenuHidden={false}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    style={{
                        position: 'absolute',
                        top: 0,
                        right: 0,
                        bottom: 0,
                        left: 0,
                        opacity: 0.011,
                        fontSize: 16,
                        color: 'transparent',
                    }}
                />
            </Pressable>
            {error ? (
                <Text
                    accessibilityLiveRegion="polite"
                    style={{ ...sf.body, fontSize: 14, color: c.cross }}
                >
                    {error}
                </Text>
            ) : null}
        </View>
    );
}

function Caret({ color }: { color: string }) {
    const blink = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.delay(450),
                Animated.timing(blink, {
                    toValue: 0,
                    duration: 80,
                    useNativeDriver: true,
                }),
                Animated.delay(350),
                Animated.timing(blink, {
                    toValue: 1,
                    duration: 80,
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();

        return () => loop.stop();
    }, [blink]);

    return (
        <Animated.View
            style={{
                width: 2,
                height: 26,
                borderRadius: 1,
                backgroundColor: color,
                opacity: blink,
            }}
        />
    );
}
