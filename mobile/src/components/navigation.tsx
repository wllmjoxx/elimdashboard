import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import type { ComponentProps } from 'react';
import { BlurView } from 'expo-blur';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, sf, type Palette, space, usePalette } from '@/theme';

import { TabBarInset } from './tab-inset';
import { GlassEdges, tap } from './ui';

/**
 * Header of every stack: same color as the page, no line, a short centered
 * title. It stays in place while the page scrolls.
 */
// Light blur: what scrolls under a bar stays recognisable, like iOS 26.
const NAV_BLUR = 30;

/** The thinnest blur material on iOS: clear glass that still hides text. */
function clearTint(c: Palette) {
    if (Platform.OS === 'ios') {
        return c.dark
            ? ('systemUltraThinMaterialDark' as const)
            : ('systemUltraThinMaterialLight' as const);
    }

    // Android and web lay a tint over the blur; these are the thinnest.
    return c.dark
        ? ('systemUltraThinMaterialDark' as const)
        : ('default' as const);
}

export function headerOptions(
    c: Palette,
): ComponentProps<typeof Stack>['screenOptions'] {
    return {
        headerTintColor: c.text,
        headerTitle: ({ children }) => (
            <Text
                numberOfLines={1}
                style={{
                    ...sf.uiBold,
                    fontSize: 16,
                    color: c.text,
                }}
            >
                {children}
            </Text>
        ),
        // iOS 26: the header is clear glass over the page, which scrolls
        // under it.
        headerTransparent: true,
        headerBackground: () => (
            <View style={StyleSheet.absoluteFill}>
                <BlurView
                    intensity={NAV_BLUR}
                    tint={clearTint(c)}
                    experimentalBlurMethod="dimezisBlurView"
                    style={StyleSheet.absoluteFill}
                />
                <View
                    style={[
                        StyleSheet.absoluteFill,
                        {
                            backgroundColor: c.dark
                                ? 'rgba(11,10,15,0.18)'
                                : 'rgba(247,243,238,0.18)',
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: c.glassRimLow,
                        },
                    ]}
                />
            </View>
        ),
        headerShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        headerTitleAlign: 'center',
        contentStyle: { backgroundColor: c.background },
    };
}

type Icon = keyof typeof Ionicons.glyphMap;

export type AppTab = {
    /** Route group of the tab, e.g. "(beranda)". */
    name: string;
    title: string;
    icon: Icon;
    iconActive: Icon;
    /** Red count on the icon (unread notifications). */
    badge?: number;
};

type TabBarProps = Parameters<
    NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

const BAR_HEIGHT = 64;
const BAR_GAP = 12; // space under the floating bar

/**
 * Floating dark pill in the middle of the bottom edge, like the reference
 * app (and Instagram's glass bar): round icon buttons, the open tab sits
 * in a light circle. Frosted on phones that can blur.
 */
function GlassTabBar({
    state,
    descriptors,
    emitter,
    navigateToTab,
    tabs,
}: TabBarProps & { tabs: AppTab[] }) {
    const c = usePalette();
    const insets = useSafeAreaInsets();

    return (
        <View
            pointerEvents="box-none"
            style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: insets.bottom + BAR_GAP,
                alignItems: 'center',
            }}
        >
            <View
                accessibilityRole="tablist"
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    alignSelf: 'stretch',
                    marginHorizontal: space.lg + 4,
                    height: BAR_HEIGHT,
                    paddingHorizontal: 6,
                    borderRadius: BAR_HEIGHT / 2,
                    overflow: 'hidden',
                    shadowColor: c.glassShadow,
                    shadowOpacity: c.dark ? 0.5 : 0.18,
                    shadowRadius: 24,
                    shadowOffset: { width: 0, height: 10 },
                    elevation: 12,
                }}
            >
                {/* Clear, strongly blurred glass, like iOS Control Center. */}
                <BlurView
                    intensity={NAV_BLUR}
                    tint={clearTint(c)}
                    experimentalBlurMethod="dimezisBlurView"
                    style={StyleSheet.absoluteFill}
                />
                <View
                    style={[
                        StyleSheet.absoluteFill,
                        {
                            // Neutral light grey glass, as on iOS 26 tab bars.
                            backgroundColor: c.dark
                                ? 'rgba(150,150,160,0.30)'
                                : 'rgba(236,236,240,0.58)',
                        },
                    ]}
                />
                <GlassEdges radius={BAR_HEIGHT / 2} bevel={6} />
                {state.routes.map((route, index) => {
                    const tab = tabs.find((t) => t.name === route.name);
                    const focused = state.index === index;
                    const options = descriptors[route.key]?.options;

                    if (!tab) return null;

                    return (
                        <Pressable
                            key={route.key}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: focused }}
                            accessibilityLabel={
                                tab.badge
                                    ? `${tab.title}, ${tab.badge} belum dibaca`
                                    : tab.title
                            }
                            testID={options?.tabBarButtonTestID}
                            onPress={() => {
                                tap();
                                const event = emitter.emit({
                                    type: 'tabPress',
                                    target: route.key,
                                    canPreventDefault: true,
                                });

                                if (!focused && !event.defaultPrevented) {
                                    navigateToTab(route.key);
                                }
                            }}
                            style={({ pressed }) => ({
                                flex: 1,
                                height: BAR_HEIGHT - 12,
                                borderRadius: (BAR_HEIGHT - 12) / 2,
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                overflow: 'hidden',
                                // The open tab sits in a grey capsule.
                                backgroundColor: focused
                                    ? c.dark
                                        ? 'rgba(255,255,255,0.16)'
                                        : 'rgba(0,0,0,0.08)'
                                    : 'transparent',
                                transform: [{ scale: pressed ? 0.92 : 1 }],
                            })}
                        >
                            {focused ? (
                                <GlassEdges
                                    radius={(BAR_HEIGHT - 12) / 2}
                                    bevel={4}
                                />
                            ) : null}
                            <View>
                                <Ionicons
                                    name={focused ? tab.iconActive : tab.icon}
                                    size={23}
                                    color={focused ? c.flame : c.text}
                                />
                                {tab.badge ? (
                                    <View
                                        style={{
                                            position: 'absolute',
                                            top: -4,
                                            right: -9,
                                            minWidth: 17,
                                            height: 17,
                                            paddingHorizontal: 4,
                                            borderRadius: 9,
                                            backgroundColor: '#ff3b30',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}
                                    >
                                        <Text
                                            style={{
                                                ...sf.uiBold,
                                                fontSize: 10,
                                                color: '#fff',
                                            }}
                                        >
                                            {tab.badge > 99 ? '99+' : tab.badge}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                            <Text
                                numberOfLines={1}
                                style={{
                                    ...sf.uiBold,
                                    fontSize: 10,
                                    color: focused ? c.flame : c.text,
                                }}
                            >
                                {tab.title}
                            </Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

export function AppTabs({ tabs }: { tabs: AppTab[] }) {
    const c = usePalette();
    const insets = useSafeAreaInsets();

    return (
        <TabBarInset.Provider
            value={BAR_HEIGHT + BAR_GAP + insets.bottom + space.sm}
        >
            <Tabs
                tabBar={(props) => <GlassTabBar {...props} tabs={tabs} />}
                screenOptions={{
                    headerShown: false,
                    sceneStyle: { backgroundColor: c.background },
                }}
            >
                {tabs.map((tab) => (
                    <Tabs.Screen
                        key={tab.name}
                        name={tab.name}
                        options={{ title: tab.title }}
                    />
                ))}
            </Tabs>
        </TabBarInset.Provider>
    );
}

/**
 * Stack inside one tab. The tab's first screen draws its own TopBar (no
 * system header); screens opened from it get the slim header.
 */
export function TabStack({
    screen = 'index',
}: {
    /** Kept for older callers; the TopBar shows the title now. */
    title?: string;
    /** File name of the tab's screen inside its group. */
    screen?: string;
}) {
    const c = usePalette();

    return (
        <Stack screenOptions={headerOptions(c)}>
            <Stack.Screen name={screen} options={{ headerShown: false }} />
        </Stack>
    );
}
