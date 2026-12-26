import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    AccessibilityInfo,
    type LayoutChangeEvent,
    Pressable,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import Animated, {
    Easing,
    interpolate,
    ReduceMotion,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withSpring,
    withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
    hideIsland,
    type IslandMessage,
    newsInIsland,
    useIsland,
} from '@/lib/island';
import { storage } from '@/lib/storage';
import { OnDarkPage, sf, space, usePalette } from '@/theme';

import { GlassPane, glassShadow } from './glass';
import { useInbox } from './inbox-sheet';

const SEEN_KEY = 'ggp.notifications.seen';
const ROWS = 3;
const looks = {
    success: { icon: 'checkmark', light: '#2f9e56', dark: '#6fdc93' },
    error: { icon: 'alert-circle-outline', light: '#d64541', dark: '#ff8f88' },
    news: { icon: 'notifications', light: '#ea6a10', dark: '#fb923c' },
} as const;

/** The bar that waits; the capsule grows out of it and back into it. */
const SEED = { width: 44, height: 6 };
const RADIUS = 25;
/** Pages that are dark in either theme. */
const DARK_PAGES = /^\/(masuk|daftar|akses)(\/|$)/;

/** Swells softly past its size and comes to rest, like a drop. */
const SWELL = { damping: 17, stiffness: 165, mass: 0.95 };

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
 * Feedback and new notifications in a capsule of glass at the top of the
 * screen. It moves like the Dynamic Island: a small capsule swells to the
 * size of its words and draws together again before it goes. Its size really
 * changes (on the native thread), so the round ends stay round.
 */
export function Island() {
    const message = useIsland();
    const path = usePathname();

    return (
        <OnDarkPage.Provider value={DARK_PAGES.test(path)}>
            <Standby away={!!message && !message.leaving} />
            {message ? <Capsule key={message.id} message={message} /> : null}
        </OnDarkPage.Provider>
    );
}

/** Always there, on light and on dark: a rim of the other tone. */
function Standby({ away }: { away: boolean }) {
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const seen = useSharedValue(1);

    useEffect(() => {
        // Back when the capsule has drawn together to the same size.
        seen.value = away
            ? withTiming(0, { duration: 160 })
            : withDelay(480, withTiming(1, { duration: 200 }));
    }, [away, seen]);

    const style = useAnimatedStyle(() => ({ opacity: seen.value }));

    return (
        <Animated.View
            pointerEvents="none"
            style={[
                {
                    position: 'absolute',
                    top: insets.top + space.xs,
                    alignSelf: 'center',
                    ...SEED,
                    borderRadius: SEED.height / 2,
                    backgroundColor: c.dark
                        ? 'rgba(255,255,255,0.68)'
                        : 'rgba(24,24,32,0.6)',
                    boxShadow: c.dark
                        ? '0 0 0 1px rgba(0,0,0,0.35)'
                        : '0 0 0 1px rgba(255,255,255,0.55)',
                    zIndex: 90,
                },
                style,
            ]}
        />
    );
}

function Capsule({ message }: { message: IslandMessage }) {
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const { width: screen } = useWindowDimensions();
    const room = Math.min(screen - space.md * 2, 480);
    const isNews = message.kind === 'news';
    const [size, setSize] = useState<{ width: number; height: number }>();
    const width = useSharedValue(SEED.width);
    const height = useSharedValue(SEED.height);
    const seen = useSharedValue(0);
    const words = useSharedValue(0);
    const light = useSharedValue(0);
    const orb = useSharedValue(0);
    const started = useRef(false);

    useEffect(() => {
        AccessibilityInfo.announceForAccessibility(
            isNews ? (message.news[0]?.title ?? '') : message.text,
        );
        // Once, as it comes up.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Grows to its words, and again when another notification joins.
    useEffect(() => {
        if (!size || message.leaving) return;

        const wait = started.current ? 0 : 90;
        started.current = true;
        seen.value = withTiming(1, { duration: 200 });
        width.value = withDelay(wait, withSpring(size.width, SWELL));
        height.value = withDelay(wait + 40, withSpring(size.height, SWELL));
        words.value = withDelay(
            wait + 170,
            withTiming(1, { duration: 380, easing: Easing.out(Easing.cubic) }),
        );
        light.value = withDelay(
            wait + 60,
            withTiming(1, {
                duration: 950,
                easing: Easing.inOut(Easing.quad),
                reduceMotion: ReduceMotion.System,
            }),
        );
    }, [height, light, message.leaving, seen, size, width, words]);

    useEffect(() => {
        if (!message.leaving) return;

        const wait = isNews ? 200 : 70;
        const together = {
            duration: 440,
            easing: Easing.bezier(0.5, 0, 0.15, 1),
        };
        orb.value = withTiming(1, {
            duration: 680,
            easing: Easing.bezier(0.5, 0, 0.25, 1),
        });
        words.value = withTiming(0, { duration: 170 });
        height.value = withDelay(wait, withTiming(SEED.height, together));
        width.value = withDelay(wait + 30, withTiming(SEED.width, together));
        seen.value = withDelay(wait + 430, withTiming(0, { duration: 200 }));
    }, [height, isNews, message.leaving, orb, seen, width, words]);

    const shell = useAnimatedStyle(() => ({
        width: width.value,
        height: height.value,
        opacity: seen.value,
    }));
    const text = useAnimatedStyle(() => ({
        opacity: words.value,
        transform: [{ scale: interpolate(words.value, [0, 1], [0.94, 1]) }],
    }));
    const sheen = useAnimatedStyle(() => ({
        opacity: interpolate(light.value, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
        transform: [
            {
                translateX: interpolate(
                    light.value,
                    [0, 1],
                    [-120, (size?.width ?? room) + 40],
                ),
            },
            { rotate: '18deg' },
        ],
    }));

    // The bell is the middle of the three buttons at the top right.
    const bell = {
        x: screen - space.md - 44 * 1.5 - 12,
        y: 26 - space.xs - 12,
    };
    const from = { x: (screen - (size?.width ?? 0)) / 2 + 14, y: 13 };
    const swim = useAnimatedStyle(() => ({
        opacity: interpolate(orb.value, [0, 0.05, 0.8, 1], [0, 1, 1, 0]),
        transform: [
            { translateX: orb.value * (bell.x - from.x) },
            {
                translateY: interpolate(
                    orb.value,
                    [0, 0.5, 1],
                    [0, (bell.y - from.y) / 2 - 8, bell.y - from.y],
                ),
            },
            { scaleX: interpolate(orb.value, [0, 0.5, 1], [1, 1.35, 0.5]) },
            { scaleY: interpolate(orb.value, [0, 0.5, 1], [1, 0.74, 0.5]) },
        ],
    }));

    const measure = (event: LayoutChangeEvent) => {
        const { width: w, height: h } = event.nativeEvent.layout;
        const next = { width: Math.ceil(w), height: Math.ceil(h) };
        setSize((old) =>
            old?.width === next.width && old.height === next.height
                ? old
                : next,
        );
    };
    const glint = (alpha: number) =>
        `rgba(255,255,255,${c.dark ? alpha * 0.25 : alpha})`;

    return (
        <View
            pointerEvents="box-none"
            style={{
                position: 'absolute',
                top: insets.top + space.xs,
                left: 0,
                right: 0,
                alignItems: 'center',
                zIndex: 600,
            }}
        >
            {/* Never seen: tells how large the words are. */}
            <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                onLayout={measure}
                style={{
                    position: 'absolute',
                    opacity: 0,
                    maxWidth: room,
                    width: isNews ? room : undefined,
                }}
            >
                <Words message={message} />
            </View>
            <Animated.View
                style={[{ borderRadius: RADIUS, ...glassShadow(c) }, shell]}
            >
                <GlassPane radius={RADIUS} firm />
                <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                        const item = message.news[0];
                        hideIsland();
                        if (item?.screen) router.push(item.screen as Href);
                    }}
                    style={{
                        flex: 1,
                        borderRadius: RADIUS,
                        overflow: 'hidden',
                        alignItems: 'center',
                    }}
                >
                    <Animated.View
                        pointerEvents="none"
                        style={[
                            {
                                position: 'absolute',
                                top: -40,
                                bottom: -40,
                                left: 0,
                                width: 80,
                            },
                            sheen,
                        ]}
                    >
                        <LinearGradient
                            colors={[glint(0), glint(0.7), glint(0)]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={{ flex: 1 }}
                        />
                    </Animated.View>
                    <Animated.View style={[{ width: size?.width }, text]}>
                        <Words message={message} />
                    </Animated.View>
                </Pressable>
            </Animated.View>
            {isNews && message.leaving ? (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        { position: 'absolute', left: from.x, top: from.y },
                        swim,
                    ]}
                >
                    <Sign kind="news" />
                </Animated.View>
            ) : null}
        </View>
    );
}

function Sign({ kind }: { kind: IslandMessage['kind'] }) {
    const c = usePalette();
    const look = looks[kind];

    return (
        <View style={{ width: 24, height: 24, alignItems: 'center' }}>
            <Ionicons
                name={look.icon}
                size={kind === 'news' ? 20 : 22}
                color={c.dark ? look.dark : look.light}
                style={{ lineHeight: 24 }}
            />
        </View>
    );
}

function Words({ message }: { message: IslandMessage }) {
    const c = usePalette();
    const rows = message.news.slice(0, ROWS);
    const more = message.news.length - rows.length;

    if (message.kind !== 'news') {
        return (
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: space.sm,
                    minHeight: 48,
                    paddingVertical: 10,
                    paddingLeft: 15,
                    paddingRight: 20,
                }}
            >
                <Sign kind={message.kind} />
                <Text
                    numberOfLines={3}
                    style={{
                        ...sf.ui,
                        flexShrink: 1,
                        fontSize: 15,
                        lineHeight: 20,
                        color: c.text,
                    }}
                >
                    {message.text}
                </Text>
            </View>
        );
    }

    return (
        <View>
            {rows.map((item, index) => (
                <View
                    key={item.id}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                        minHeight: 50,
                        paddingVertical: 8,
                        paddingLeft: 14,
                        paddingRight: 20,
                        borderTopWidth:
                            index > 0 ? StyleSheet.hairlineWidth : 0,
                        borderTopColor: c.border,
                    }}
                >
                    <Sign kind="news" />
                    <View style={{ flexShrink: 1 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                ...sf.uiBold,
                                fontSize: 15,
                                color: c.text,
                            }}
                        >
                            {item.title}
                        </Text>
                        {item.body ? (
                            <Text
                                numberOfLines={rows.length > 1 ? 1 : 2}
                                style={{
                                    ...sf.body,
                                    fontSize: 13,
                                    lineHeight: 17,
                                    color: c.dark ? '#c4c4ca' : '#4f4f56',
                                }}
                            >
                                {item.body}
                            </Text>
                        ) : null}
                    </View>
                </View>
            ))}
            {more > 0 ? (
                <Text
                    style={{
                        ...sf.body,
                        fontSize: 13,
                        color: c.dark ? '#c4c4ca' : '#4f4f56',
                        paddingLeft: 50,
                        paddingBottom: 12,
                    }}
                >
                    +{more} lainnya
                </Text>
            ) : null}
        </View>
    );
}
