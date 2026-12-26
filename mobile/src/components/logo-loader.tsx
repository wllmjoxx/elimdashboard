import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
    Easing,
    interpolate,
    ReduceMotion,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withRepeat,
    withTiming,
} from 'react-native-reanimated';

import { useLogo } from '@/lib/logo';

const SIZE = 96;
/** One filling, a moment of rest, and fading out again. */
const ROUND = 2600;
const FULL = 0.62;
const REST = 0.8;

/**
 * Waiting for a page: the church's logo fills from below like water that
 * sways, and starts again. The clear logo behind shows what will be filled.
 */
export function LogoLoader() {
    const { source, placeholder, tile } = useLogo({ bare: true });
    const logo = tile ? Math.round(SIZE * 0.8) : Math.round(SIZE * 0.96);
    const seen = useSharedValue(0);
    const round = useSharedValue(0);

    useEffect(() => {
        // A page that is there at once does not flash a logo first.
        seen.value = withDelay(140, withTiming(1, { duration: 260 }));
        round.value = withRepeat(
            withTiming(1, {
                duration: ROUND,
                easing: Easing.linear,
                reduceMotion: ReduceMotion.System,
            }),
            -1,
        );
    }, [round, seen]);

    const level = (at: number) => {
        'worklet';
        const x = Math.min(1, at / FULL);

        // How far the surface still is from the top.
        return (1 - x * x * (3 - 2 * x)) * logo * 1.12;
    };
    const tilt = (at: number) => {
        'worklet';
        // Sways less and less as it comes to rest at the top.
        const calm = Math.max(0, 1 - at / FULL);

        return Math.sin(at * Math.PI * 7) * (3 + 9 * calm);
    };

    // The surface moves, and the picture in it the same way back: only the
    // edge of the water is seen to move.
    const water = useAnimatedStyle(() => ({
        opacity: interpolate(round.value, [0, REST, 0.97, 1], [1, 1, 0, 0]),
        transform: [
            { rotate: `${tilt(round.value)}deg` },
            { translateY: level(round.value) },
        ],
    }));
    const still = useAnimatedStyle(() => ({
        transform: [
            { translateY: -level(round.value) },
            { rotate: `${-tilt(round.value)}deg` },
        ],
    }));
    const box = useAnimatedStyle(() => ({
        opacity: seen.value,
        transform: [
            {
                scale: interpolate(
                    round.value,
                    [0, FULL, (FULL + REST) / 2, REST, 1],
                    [1, 1, 1.045, 1, 1],
                ),
            },
        ],
    }));

    const picture = (
        <Image
            source={source}
            placeholder={placeholder}
            placeholderContentFit="contain"
            style={{ width: logo, height: logo }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
        />
    );

    return (
        <Animated.View
            accessibilityRole="progressbar"
            accessibilityLabel="Memuat"
            style={[
                {
                    width: SIZE,
                    height: SIZE,
                    borderRadius: SIZE * 0.27,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: tile ?? 'transparent',
                },
                box,
            ]}
        >
            <View style={{ width: logo, height: logo }}>
                <View style={{ opacity: 0.2 }}>{picture}</View>
                {/* Wider than the logo, so a tilted edge still covers it. */}
                <Animated.View
                    style={[
                        StyleSheet.absoluteFill,
                        {
                            left: -logo / 2,
                            right: -logo / 2,
                            bottom: -logo / 2,
                            top: -logo / 2 + logo * 0.44,
                            overflow: 'hidden',
                        },
                        water,
                    ]}
                >
                    <Animated.View
                        style={[
                            StyleSheet.absoluteFill,
                            {
                                alignItems: 'center',
                                paddingTop: logo * 0.06,
                            },
                            still,
                        ]}
                    >
                        {picture}
                    </Animated.View>
                </Animated.View>
            </View>
        </Animated.View>
    );
}
