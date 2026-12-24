import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fonts, type Palette, space, usePalette } from '@/theme';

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

/**
 * Floating dark pill at the bottom with round icon buttons; the open tab
 * sits in an orange circle. Fixed in place: pages scroll above it.
 */
function FloatingTabBar({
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
                backgroundColor: c.background,
                alignItems: 'center',
                paddingTop: space.sm,
                paddingBottom: Math.max(insets.bottom, space.md),
            }}
        >
            <View
                accessibilityRole="tablist"
                style={{
                    flexDirection: 'row',
                    gap: 6,
                    backgroundColor: c.ink,
                    borderRadius: 999,
                    padding: 6,
                    shadowColor: '#000',
                    shadowOpacity: 0.22,
                    shadowRadius: 18,
                    shadowOffset: { width: 0, height: 8 },
                    elevation: 10,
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
                            hitSlop={4}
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
                                width: 52,
                                height: 52,
                                borderRadius: 26,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: focused
                                    ? c.flame
                                    : pressed
                                      ? 'rgba(255,255,255,0.12)'
                                      : 'transparent',
                            })}
                        >
                            <Ionicons
                                name={focused ? tab.iconActive : tab.icon}
                                size={22}
                                color={
                                    focused
                                        ? c.onFlame
                                        : 'rgba(255,255,255,0.72)'
                                }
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

    return (
        <Tabs
            tabBar={(props) => <FloatingTabBar {...props} tabs={tabs} />}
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
