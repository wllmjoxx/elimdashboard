import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Pressable,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '@/lib/api';
import { storage } from '@/lib/storage';
import type { InboxItem, Paginated } from '@/lib/types';
import { radius, sf, space, usePalette } from '@/theme';

type Inbox = Paginated<InboxItem> & { unread: number };

const SEEN_KEY = 'ggp.notifications.seen';

/** Unread count for the Notifikasi tab, checked every 30 seconds. */
export function useInbox() {
    return useQuery({
        queryKey: ['inbox-badge'],
        queryFn: () => api<Inbox>('/notifications?page=1'),
        refetchInterval: 30_000,
        staleTime: 10_000,
    });
}

/**
 * A new notification shows as a glass banner at the top for 5 seconds,
 * then shrinks and flies into the Notifikasi tab; only then is it counted
 * on the tab. Looking at the list does not lower the count: only opening a
 * notification does.
 */
export function NotificationFlyer({
    tabIndex,
    tabCount,
    onLanded,
}: {
    /** Position of the Notifikasi tab in the bar. */
    tabIndex: number;
    tabCount: number;
    /** How many are still in the air (not counted yet). */
    onLanded: (flying: number) => void;
}) {
    const inbox = useInbox();
    const [queue, setQueue] = useState<InboxItem[]>([]);
    const seen = useRef<Set<string> | null>(null);

    useEffect(() => {
        void storage.getItemAsync(SEEN_KEY).then((raw) => {
            seen.current = new Set(raw ? (JSON.parse(raw) as string[]) : []);

            if (!raw && inbox.data) {
                // First run: what is already there is old news.
                inbox.data.data.forEach((item) => seen.current?.add(item.id));
                void storage.setItemAsync(
                    SEEN_KEY,
                    JSON.stringify([...seen.current].slice(-40)),
                );
            }
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const known = seen.current;

        if (!inbox.data || !known) return;

        const fresh = inbox.data.data.filter(
            (item) => !item.read && !known.has(item.id),
        );

        if (fresh.length === 0) return;

        fresh.forEach((item) => known.add(item.id));
        void storage.setItemAsync(
            SEEN_KEY,
            JSON.stringify([...known].slice(-40)),
        );
        setQueue((current) => [...current, ...fresh.slice(0, 3)]);
    }, [inbox.data]);

    useEffect(() => onLanded(queue.length), [queue.length, onLanded]);

    const item = queue[0];

    return item ? (
        <Banner
            key={item.id}
            item={item}
            tabIndex={tabIndex}
            tabCount={tabCount}
            onDone={() => setQueue((current) => current.slice(1))}
        />
    ) : null;
}

function Banner({
    item,
    tabIndex,
    tabCount,
    onDone,
}: {
    item: InboxItem;
    tabIndex: number;
    tabCount: number;
    onDone: () => void;
}) {
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const enter = useRef(new Animated.Value(0)).current;
    const fly = useRef(new Animated.Value(0)).current;
    const [bannerHeight, setBannerHeight] = useState(76);

    // Where the Notifikasi tab sits in the floating bar.
    const barLeft = space.lg + 4 + 6;
    const tabWidth = (width - barLeft * 2) / tabCount;
    const targetX = barLeft + tabWidth * (tabIndex + 0.5) - width / 2;
    const top = insets.top + space.sm;
    const targetY = height - insets.bottom - 12 - 32 - (top + bannerHeight / 2);

    useEffect(() => {
        Animated.spring(enter, {
            toValue: 1,
            useNativeDriver: true,
            damping: 16,
            stiffness: 180,
        }).start();
        const timer = setTimeout(() => {
            Animated.timing(fly, {
                toValue: 1,
                duration: 650,
                easing: Easing.bezier(0.55, 0, 0.3, 1),
                useNativeDriver: true,
            }).start(onDone);
        }, 5000);

        return () => clearTimeout(timer);
    }, [enter, fly, onDone]);

    return (
        <Animated.View
            pointerEvents="box-none"
            onLayout={(event) =>
                setBannerHeight(event.nativeEvent.layout.height)
            }
            style={{
                position: 'absolute',
                top,
                left: space.lg,
                right: space.lg,
                zIndex: 50,
                opacity: fly.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.2],
                }),
                transform: [
                    {
                        translateY: Animated.add(
                            enter.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-40, 0],
                            }),
                            fly.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0, targetY],
                            }),
                        ),
                    },
                    {
                        translateX: fly.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0, targetX],
                        }),
                    },
                    {
                        scale: fly.interpolate({
                            inputRange: [0, 1],
                            outputRange: [1, 0.06],
                        }),
                    },
                ],
            }}
        >
            <Pressable
                accessibilityRole="button"
                onPress={() => {
                    if (item.screen) router.push(item.screen as Href);
                }}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    padding: space.md,
                    borderRadius: radius.card,
                    backgroundColor: c.dark
                        ? 'rgba(44,44,48,0.94)'
                        : 'rgba(255,255,255,0.96)',
                    shadowColor: '#000',
                    shadowOpacity: 0.25,
                    shadowRadius: 20,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 10,
                }}
            >
                <View
                    style={{
                        width: 38,
                        height: 38,
                        borderRadius: 11,
                        backgroundColor: c.flame,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Ionicons name="notifications" size={19} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text
                        numberOfLines={1}
                        style={{ ...sf.uiBold, fontSize: 15, color: c.text }}
                    >
                        {item.title}
                    </Text>
                    {item.body ? (
                        <Text
                            numberOfLines={2}
                            style={{ ...sf.body, fontSize: 13, color: c.muted }}
                        >
                            {item.body}
                        </Text>
                    ) : null}
                </View>
            </Pressable>
        </Animated.View>
    );
}
