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

const BAR_HEIGHT = 50;

/**
 * Slim bar fixed to the bottom edge, like Instagram: small outline icons,
 * the open tab filled in orange, frosted glass so the page shows faintly
 * behind it.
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
            style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.border,
                overflow: 'hidden',
            }}
        >
            <BlurView
                intensity={Platform.OS === 'ios' ? 60 : 40}
                tint={
                    c.dark
                        ? 'systemChromeMaterialDark'
                        : 'systemChromeMaterialLight'
                }
                experimentalBlurMethod="dimezisBlurView"
                style={StyleSheet.absoluteFill}
            />
            <View
                style={[
                    StyleSheet.absoluteFill,
                    {
                        backgroundColor: c.dark
                            ? 'rgba(14,13,18,0.55)'
                            : 'rgba(246,244,250,0.6)',
                    },
                ]}
            />
            <View
                accessibilityRole="tablist"
                style={{
                    flexDirection: 'row',
                    height: BAR_HEIGHT,
                    marginBottom: insets.bottom,
                }}
            >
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
                                flex: 1,
                                alignItems: 'center',
                                justifyContent: 'center',
                                opacity: pressed ? 0.6 : 1,
                            })}
                        >
                            <Ionicons
                                name={focused ? tab.iconActive : tab.icon}
                                size={24}
                                color={focused ? c.flame : c.text}
                            />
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
        <TabBarInset.Provider value={BAR_HEIGHT + insets.bottom}>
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

/** Stack inside one tab, so the tab gets the app header. */
export function TabStack({
    title,
    screen = 'index',
}: {
    title: string;
    /** File name of the tab's screen inside its group. */
    screen?: string;
}) {
    const c = usePalette();

    return (
        <Stack screenOptions={headerOptions(c)}>
            <Stack.Screen name={screen} options={{ title }} />
        </Stack>
    );
}
