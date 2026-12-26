import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    Animated,
    Easing,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
    hideIsland,
    type IslandMessage,
    LEAVES,
    newsInIsland,
    useIsland,
} from '@/lib/island';
import { storage } from '@/lib/storage';
import { sf, space } from '@/theme';

import { useGlassLevel } from './glass';
import { useInbox } from './inbox-sheet';

const SEEN_KEY = 'ggp.notifications.seen';
const ROWS = 3;
/** Living light, as around Siri: the colours run round the island. */
const LIGHT = [
    '#e9a184',
    '#d592b4',
    '#a79bd8',
    '#8fb0dc',
    '#9ccbd3',
    '#a79bd8',
    '#d592b4',
    '#e9a184',
] as const;

const looks = {
    success: { icon: 'checkmark', color: '#34c759' },
    error: { icon: 'close', color: '#ff3b30' },
    news: { icon: 'notifications', color: '#f97316' },
} as const;

/** Hands new notifications to the island, each only once on this phone. */
export function IslandNews() {
    const inbox = useInbox();
    const seen = useRef<Set<string> | null>(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        void storage.getItemAsync(SEEN_KEY).then((raw) => {
            seen.current = raw ? new Set(JSON.parse(raw) as string[]) : null;
            setReady(true);
        });
    }, []);

    useEffect(() => {
        if (!inbox.data || !ready) return;

        const items = inbox.data.data;
        const known = seen.current;
        // First run: what is already there is old news.
        const fresh = known
            ? items.filter((item) => !item.read && !known.has(item.id))
            : [];

        if (known && fresh.length === 0) return;

        seen.current = known ?? new Set();
        (known ? fresh : items).forEach((item) => seen.current?.add(item.id));
        void storage.setItemAsync(
            SEEN_KEY,
            JSON.stringify([...seen.current].slice(-40)),
        );

        if (fresh.length > 0) newsInIsland(fresh);
    }, [inbox.data, ready]);

    return null;
}

/**
 * Feedback and new notifications in a black drop that swells out of the top
 * of the screen, like the Dynamic Island, with light running round it. Only
 * transforms and opacity move, on the native side.
 */
export function Island() {
    const message = useIsland();

    return message ? <Drop key={message.id} message={message} /> : null;
}

/** 0 to 1 and on, for as long as it is on the screen. */
function useLoop(duration: number, back: boolean, runs: boolean) {
    const value = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (!runs) return;

        const go = (toValue: number) =>
            Animated.timing(value, {
                toValue,
                duration,
                easing: back ? Easing.inOut(Easing.sin) : Easing.linear,
                useNativeDriver: true,
            });
        const loop = Animated.loop(
            back ? Animated.sequence([go(1), go(0)]) : go(1),
        );
        loop.start();

        return () => loop.stop();
    }, [back, duration, runs, value]);

    return value;
}

function Drop({ message }: { message: IslandMessage }) {
    const insets = useSafeAreaInsets();
    const { width: screen } = useWindowDimensions();
    const rich = useGlassLevel() > 0;
    const [still, setStill] = useState(false);
    const [size, setSize] = useState({ width: 0, height: 0 });
    const enter = useRef(new Animated.Value(0)).current;
    const leave = useRef(new Animated.Value(0)).current;
    const orb = useRef(new Animated.Value(0)).current;
    const isNews = message.kind === 'news';
    const turn = useLoop(7000, false, !still);
    const breath = useLoop(1900, true, rich && !still);

    useEffect(() => {
        void AccessibilityInfo.isReduceMotionEnabled().then(setStill);
        AccessibilityInfo.announceForAccessibility(
            isNews ? (message.news[0]?.title ?? '') : message.text,
        );
        Animated.spring(enter, {
            toValue: 1,
            damping: 19,
            stiffness: 150,
            mass: 1,
            useNativeDriver: true,
        }).start();
        // Once, as it comes up.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!message.leaving) return;

        Animated.parallel([
            Animated.timing(orb, {
                toValue: 1,
                duration: 680,
                easing: Easing.bezier(0.5, 0, 0.25, 1),
                useNativeDriver: true,
            }),
            Animated.timing(leave, {
                toValue: 1,
                duration: LEAVES - 260,
                delay: isNews ? 220 : 60,
                easing: Easing.bezier(0.65, 0, 0.35, 1),
                useNativeDriver: true,
            }),
        ]).start();
    }, [isNews, leave, message.leaving, orb]);

    const { icon, color } = looks[message.kind];
    const square = Math.max(size.width, size.height) * 1.15;
    const rows = message.news.slice(0, ROWS);
    const more = message.news.length - rows.length;
    // The bell is the middle of the three buttons at the top right.
    const bell = {
        x: screen - space.md - 44 * 1.5 - 14,
        y: 26 - space.xs - 14,
    };
    const from = { x: (screen - size.width) / 2 + 12, y: 12 };
    const words = leave.interpolate({
        inputRange: [0, 0.3],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });
    const badge = (hidden = false) => (
        <View
            style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: color,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: hidden ? 0 : 1,
            }}
        >
            <Ionicons name={icon} size={17} color="#ffffff" />
        </View>
    );

    return (
        <View
            pointerEvents="box-none"
            style={{
                position: 'absolute',
                top: insets.top + space.xs,
                left: 0,
                right: 0,
                alignItems: 'center',
                zIndex: 90,
            }}
        >
            <Animated.View
                onLayout={(event) => {
                    const { width, height } = event.nativeEvent.layout;
                    setSize({ width, height });
                }}
                style={{
                    maxWidth: Math.min(screen - space.md * 2, 480),
                    width: isNews
                        ? Math.min(screen - space.md * 2, 480)
                        : undefined,
                    transformOrigin: 'top',
                    opacity: Animated.multiply(
                        enter.interpolate({
                            inputRange: [0, 0.15],
                            outputRange: [0, 1],
                            extrapolate: 'clamp',
                        }),
                        leave.interpolate({
                            inputRange: [0, 0.75, 1],
                            outputRange: [1, 1, 0],
                        }),
                    ),
                    transform: [
                        {
                            scaleX: Animated.multiply(
                                enter.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.3, 1],
                                }),
                                leave.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [1, 0.3],
                                }),
                            ),
                        },
                        {
                            scaleY: Animated.multiply(
                                enter.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.12, 1],
                                }),
                                leave.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [1, 0.12],
                                }),
                            ),
                        },
                    ],
                }}
            >
                {rich ? (
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            StyleSheet.absoluteFill,
                            {
                                borderRadius: 26,
                                boxShadow:
                                    '0 0 18px rgba(167,155,216,0.4), 0 6px 22px rgba(143,176,220,0.35)',
                                opacity: breath.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [1, 0.45],
                                }),
                            },
                        ]}
                    />
                ) : null}
                <View
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        top: -1.5,
                        bottom: -1.5,
                        left: -1.5,
                        right: -1.5,
                        borderRadius: 27.5,
                        overflow: 'hidden',
                    }}
                >
                    <Animated.View
                        style={{
                            position: 'absolute',
                            width: square,
                            height: square,
                            left: (size.width + 3 - square) / 2,
                            top: (size.height + 3 - square) / 2,
                            transform: [
                                {
                                    rotate: turn.interpolate({
                                        inputRange: [0, 1],
                                        outputRange: ['0deg', '360deg'],
                                    }),
                                },
                            ],
                        }}
                    >
                        <LinearGradient
                            colors={LIGHT}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={{ flex: 1 }}
                        />
                    </Animated.View>
                </View>
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        const item = message.news[0];
                        hideIsland();
                        if (item?.screen) router.push(item.screen as Href);
                    }}
                    style={{
                        minHeight: 52,
                        borderRadius: 26,
                        overflow: 'hidden',
                        backgroundColor: '#050507',
                        justifyContent: 'center',
                    }}
                >
                    {rich && !still ? <Waves width={size.width} /> : null}
                    <Animated.View style={{ opacity: words }}>
                        {isNews ? (
                            <>
                                {rows.map((item, index) => (
                                    <Row
                                        key={item.id}
                                        line={index > 0}
                                        badge={badge(
                                            message.leaving && index === 0,
                                        )}
                                    >
                                        <Text
                                            numberOfLines={1}
                                            style={{
                                                ...sf.uiBold,
                                                fontSize: 15,
                                                color: '#ffffff',
                                            }}
                                        >
                                            {item.title}
                                        </Text>
                                        {item.body ? (
                                            <Text
                                                numberOfLines={
                                                    rows.length > 1 ? 1 : 2
                                                }
                                                style={{
                                                    ...sf.body,
                                                    fontSize: 13,
                                                    lineHeight: 17,
                                                    color: 'rgba(255,255,255,0.7)',
                                                }}
                                            >
                                                {item.body}
                                            </Text>
                                        ) : null}
                                    </Row>
                                ))}
                                {more > 0 ? (
                                    <Text
                                        style={{
                                            ...sf.body,
                                            fontSize: 13,
                                            color: 'rgba(255,255,255,0.7)',
                                            paddingLeft: 52,
                                            paddingBottom: 12,
                                        }}
                                    >
                                        +{more} lainnya
                                    </Text>
                                ) : null}
                            </>
                        ) : (
                            <Row badge={badge()} centred>
                                <Text
                                    numberOfLines={3}
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 15,
                                        lineHeight: 20,
                                        color: '#ffffff',
                                    }}
                                >
                                    {message.text}
                                </Text>
                            </Row>
                        )}
                    </Animated.View>
                </Pressable>
            </Animated.View>
            {isNews && message.leaving && !still ? (
                <Animated.View
                    pointerEvents="none"
                    style={{
                        position: 'absolute',
                        left: from.x,
                        top: from.y,
                        opacity: orb.interpolate({
                            inputRange: [0, 0.8, 1],
                            outputRange: [1, 1, 0],
                        }),
                        transform: [
                            {
                                translateX: orb.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0, bell.x - from.x],
                                }),
                            },
                            {
                                translateY: orb.interpolate({
                                    inputRange: [0, 0.5, 1],
                                    outputRange: [
                                        0,
                                        (bell.y - from.y) / 2 - 8,
                                        bell.y - from.y,
                                    ],
                                }),
                            },
                            {
                                scaleX: orb.interpolate({
                                    inputRange: [0, 0.5, 1],
                                    outputRange: [1, 1.35, 0.5],
                                }),
                            },
                            {
                                scaleY: orb.interpolate({
                                    inputRange: [0, 0.5, 1],
                                    outputRange: [1, 0.74, 0.5],
                                }),
                            },
                        ],
                    }}
                >
                    {badge()}
                </Animated.View>
            ) : null}
        </View>
    );
}

function Row({
    badge,
    line = false,
    centred = false,
    children,
}: {
    badge: ReactNode;
    line?: boolean;
    /** Feedback: the same room on both sides. */
    centred?: boolean;
    children: ReactNode;
}) {
    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                minHeight: 52,
                paddingVertical: 8,
                justifyContent: centred ? 'center' : 'flex-start',
                paddingLeft: centred ? 16 : 12,
                paddingRight: centred ? 16 : 20,
                borderTopWidth: line ? StyleSheet.hairlineWidth : 0,
                borderTopColor: 'rgba(255,255,255,0.16)',
            }}
        >
            {badge}
            <View style={{ flexShrink: 1 }}>{children}</View>
        </View>
    );
}

/** Slow light along the bottom, each colour at its own pace. */
function Waves({ width }: { width: number }) {
    const paces = [
        useLoop(5200, true, true),
        useLoop(6100, true, true),
        useLoop(4600, true, true),
    ];
    const ways: [string, number, number][] = [
        ['rgba(201,135,168,0.34)', 0.05, 0.6],
        ['rgba(127,159,206,0.34)', 0.85, 0.3],
        ['rgba(148,137,200,0.32)', 0.35, 0.8],
    ];

    return (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {ways.map(([color, start, end], index) => (
                <Animated.View
                    key={color}
                    style={{
                        position: 'absolute',
                        bottom: -26,
                        left: 0,
                        width: 70,
                        height: 8,
                        borderRadius: 4,
                        boxShadow: `0 0 30px 16px ${color}`,
                        transform: [
                            {
                                translateX: paces[index]!.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [
                                        width * start,
                                        width * end - 35,
                                    ],
                                }),
                            },
                        ],
                    }}
                />
            ))}
        </View>
    );
}
