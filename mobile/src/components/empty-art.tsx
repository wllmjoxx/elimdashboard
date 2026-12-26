import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { sf, usePalette } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;

const SIZE = 116;

/** How a picture moves, by what it shows. */
function motion(icon: Icon): 'flip' | 'swing' | 'drop' | 'done' | 'float' {
    if (icon.startsWith('calendar')) return 'flip';
    if (icon.startsWith('notifications')) return 'swing';
    if (icon.startsWith('location')) return 'drop';
    if (icon.startsWith('checkmark')) return 'done';

    return 'float';
}

/** Runs 0 to 1 over and over; stands still when the phone asks for calm. */
function useLoop(duration: number, still: boolean) {
    const value = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (still) {
            value.setValue(0);

            return;
        }

        const loop = Animated.loop(
            Animated.timing(value, {
                toValue: 1,
                duration,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        );
        loop.start();

        return () => loop.stop();
    }, [value, duration, still]);

    return value;
}

/**
 * Picture of an empty page: a soft disc with two slow rings and, in the
 * middle, a small tile that moves like the thing it shows. Only moves and
 * fades, so the phone draws it without the app's help.
 */
export function EmptyArt({ icon }: { icon: Icon }) {
    const c = usePalette();
    const [still, setStill] = useState(false);

    useEffect(() => {
        void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
        const listener = AccessibilityInfo.addEventListener(
            'reduceMotionChanged',
            setStill,
        );

        return () => listener.remove();
    }, []);

    const ring = useLoop(4200, still);
    const move = useLoop(3600, still);
    const kind = motion(icon);

    const wave = (from: number) => {
        // The second ring runs half a turn behind the first.
        const at = Animated.modulo(Animated.add(ring, from), 1);

        return (
            <Animated.View
                key={from}
                style={{
                    position: 'absolute',
                    width: SIZE,
                    height: SIZE,
                    borderRadius: SIZE / 2,
                    borderWidth: 1.5,
                    borderColor: c.flame,
                    opacity: at.interpolate({
                        inputRange: [0, 0.2, 1],
                        outputRange: [0, 0.28, 0],
                    }),
                    transform: [
                        {
                            scale: at.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.62, 1.12],
                            }),
                        },
                    ],
                }}
            />
        );
    };

    return (
        <View
            accessible={false}
            importantForAccessibility="no-hide-descendants"
            style={{
                width: SIZE + 16,
                height: SIZE + 16,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {still ? null : [0, 0.5].map(wave)}
            <View
                style={{
                    width: 84,
                    height: 84,
                    borderRadius: 42,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: c.flameSoft,
                }}
            >
                {kind === 'flip' ? (
                    <CalendarLeaf still={still} />
                ) : (
                    <Moving kind={kind} move={move} icon={icon} />
                )}
            </View>
        </View>
    );
}

const STEPS = 24;
const input = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

function Moving({
    kind,
    move,
    icon,
}: {
    kind: 'swing' | 'drop' | 'done' | 'float';
    move: Animated.Value;
    icon: Icon;
}) {
    const c = usePalette();
    const along = (f: (t: number) => number) =>
        move.interpolate({ inputRange: input, outputRange: input.map(f) });
    const turn = (f: (t: number) => number) =>
        move.interpolate({
            inputRange: input,
            outputRange: input.map((t) => `${f(t).toFixed(2)}deg`),
        });
    const rest = (t: number, end: number) => (t < end ? t / end : 1);

    const transform = {
        // Rings for a moment, then hangs still.
        swing: [
            {
                rotate: turn((t) => {
                    const x = rest(t, 0.6);

                    return Math.sin(x * Math.PI * 6) * 15 * (1 - x);
                }),
            },
        ],
        // Hops and lands.
        drop: [
            {
                translateY: along((t) => {
                    const x = rest(t, 0.5);

                    return -Math.abs(Math.sin(x * Math.PI * 2)) * 12 * (1 - x);
                }),
            },
        ],
        done: [{ scale: along((t) => 1 + Math.sin(t * Math.PI * 2) * 0.05) }],
        float: [
            { translateY: along((t) => Math.sin(t * Math.PI * 2) * 4) },
            { rotate: turn((t) => Math.sin(t * Math.PI * 2 + 0.8) * 4) },
        ],
    }[kind];

    return (
        <Animated.View
            style={{
                transform,
                transformOrigin: kind === 'swing' ? 'top' : 'center',
            }}
        >
            <Ionicons name={icon} size={38} color={c.flame} />
        </Animated.View>
    );
}

/** Turns over at a quarter and back at three quarters of the loop. */
const TURNS = [0, 0.21, 0.25, 0.2501, 0.29, 0.71, 0.75, 0.7501, 0.79, 1];
const ANGLES = [0, 0, -90, 90, 0, 0, -90, 90, 0, 0].map((a) => `${a}deg`);

/** A tear-off calendar whose leaf turns between today and tomorrow. */
function CalendarLeaf({ still }: { still: boolean }) {
    const c = usePalette();
    const move = useLoop(7200, still);
    const [today] = useState(() => new Date());
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);

    const number = (day: Date, first: boolean) => (
        <Animated.Text
            style={{
                ...sf.uiBold,
                position: first ? 'relative' : 'absolute',
                fontSize: 19,
                color: c.text,
                // Changes while the leaf stands on edge.
                opacity: move.interpolate({
                    inputRange: [0, 0.25, 0.2501, 0.75, 0.7501, 1],
                    outputRange: first
                        ? [1, 1, 0, 0, 1, 1]
                        : [0, 0, 1, 1, 0, 0],
                }),
            }}
        >
            {day.getDate()}
        </Animated.Text>
    );
    const leaf = (
        <View
            style={{
                height: 30,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            {number(today, true)}
            {number(tomorrow, false)}
        </View>
    );

    return (
        <View
            style={{
                width: 46,
                borderRadius: 12,
                overflow: 'hidden',
                alignItems: 'center',
                backgroundColor: c.card,
                boxShadow: '0 4px 12px rgba(120,60,20,0.16)',
            }}
        >
            <View
                style={{
                    alignSelf: 'stretch',
                    height: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-evenly',
                    backgroundColor: c.flame,
                }}
            >
                {[0, 1].map((hole) => (
                    <View
                        key={hole}
                        style={{
                            width: 4,
                            height: 4,
                            borderRadius: 2,
                            backgroundColor: c.onFlame,
                        }}
                    />
                ))}
            </View>
            <Animated.View
                style={{
                    transform: [
                        { perspective: 300 },
                        {
                            rotateX: move.interpolate({
                                inputRange: TURNS,
                                outputRange: ANGLES,
                            }),
                        },
                    ],
                }}
            >
                {leaf}
            </Animated.View>
        </View>
    );
}
