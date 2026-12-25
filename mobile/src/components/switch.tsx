import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable } from 'react-native';

import { usePalette } from '@/theme';

import { tap } from './tap';

/** On/off switch, the same shape and colours as on the website. */
export function Switch({
    value,
    onValueChange,
    disabled,
    accessibilityLabel,
}: {
    value: boolean;
    onValueChange: (value: boolean) => void;
    disabled?: boolean;
    accessibilityLabel?: string;
}) {
    const c = usePalette();
    const slide = useRef(new Animated.Value(value ? 1 : 0)).current;

    useEffect(() => {
        const move = Animated.timing(slide, {
            toValue: value ? 1 : 0,
            duration: 200,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        });
        move.start();

        return () => move.stop();
    }, [slide, value]);

    return (
        <Pressable
            accessibilityRole="switch"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{ checked: value, disabled }}
            disabled={disabled}
            hitSlop={8}
            onPress={() => {
                tap();
                onValueChange(!value);
            }}
            style={{
                width: 51,
                height: 31,
                padding: 2,
                borderRadius: 16,
                opacity: disabled ? 0.5 : 1,
                backgroundColor: value
                    ? c.dark
                        ? '#30d158'
                        : '#34c759'
                    : c.dark
                      ? 'rgba(120,120,128,0.42)'
                      : 'rgba(120,120,128,0.32)',
            }}
        >
            <Animated.View
                style={{
                    width: 27,
                    height: 27,
                    borderRadius: 14,
                    backgroundColor: '#ffffff',
                    boxShadow:
                        '0 3px 8px rgba(0,0,0,0.15), 0 3px 1px rgba(0,0,0,0.06)',
                    transform: [
                        {
                            translateX: slide.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, 20],
                            }),
                        },
                    ],
                }}
            />
        </Pressable>
    );
}
