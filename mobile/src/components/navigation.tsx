import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import type { ComponentProps } from 'react';
import { BlurView } from 'expo-blur';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, type Palette, space, usePalette } from '@/theme';

import { TabBarInset } from './tab-inset';
import { tap } from './ui';

/**
 * Header of every stack: same color as the page, no line, a short centered
 * title. It stays in place while the page scrolls.
 */
export function headerOptions(
    c: Palette,
): ComponentProps<typeof Stack>['screenOptions'] {
    return {
        headerTintColor: c.text,
        headerTitle: ({ children }) => (
            <Text
                numberOfLines={1}
                style={{
                    fontFamily: fonts.uiBold,
                    fontSize: 16,
                    color: c.text,
                }}
            >
                {children}
            </Text>
        ),
        headerStyle: { backgroundColor: c.background },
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
};

type TabBarProps = Parameters<
    NonNullable<ComponentProps<typeof Tabs>['tabBar']>
>[0];

const BAR_HEIGHT = 64;
const BAR_GAP = 12; // space under the floating bar
const DOT = 48; // round button of one tab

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
                    gap: 6,
                    height: BAR_HEIGHT,
                    paddingHorizontal: 8,
                    borderRadius: BAR_HEIGHT / 2,
                    overflow: 'hidden',
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: 'rgba(255,255,255,0.14)',
                    shadowColor: '#000',
                    shadowOpacity: 0.25,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 12,
                }}
            >
                <BlurView
                    intensity={Platform.OS === 'ios' ? 50 : 30}
                    tint="dark"
                    experimentalBlurMethod="dimezisBlurView"
                    style={StyleSheet.absoluteFill}
                />
                <View
                    style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: 'rgba(20,19,24,0.86)' },
                    ]}
                />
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
                            accessibilityLabel={tab.title}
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
                                width: DOT,
                                height: DOT,
                                borderRadius: DOT / 2,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: focused
                                    ? '#f7f3ee'
                                    : 'transparent',
                                transform: [{ scale: pressed ? 0.92 : 1 }],
                            })}
                        >
                            <Ionicons
                                name={focused ? tab.iconActive : tab.icon}
                                size={22}
                                color={focused ? '#141318' : '#d9d6de'}
                            />
                            {focused ? (
                                <View
                                    style={{
                                        position: 'absolute',
                                        bottom: 6,
                                        width: 4,
                                        height: 4,
                                        borderRadius: 2,
                                        backgroundColor: c.flame,
                                    }}
                                />
                            ) : null}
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
