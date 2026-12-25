import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { sf, space, usePalette, type Palette } from '@/theme';

import { GlassPane, glassShadow } from './glass';
import { TabBarInset } from './tab-inset';
import { tap } from './tap';

const HEADER_HEIGHT = 56;

type HeaderProps = {
    title: string;
    canGoBack: boolean;
    onBack: () => void;
    right?: React.ReactNode;
};

/**
 * Header of every screen that opens on top of another: a round glass back
 * button, the title in the middle and at most one button on the right. The
 * page scrolls under it and fades out, so nothing is cut or doubled.
 */
function GlassHeader({ title, canGoBack, onBack, right }: HeaderProps) {
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const page = c.dark ? '0,0,0' : '242,242,247';

    return (
        <View
            pointerEvents="box-none"
            style={{ height: insets.top + HEADER_HEIGHT }}
        >
            <LinearGradient
                pointerEvents="none"
                colors={[
                    `rgba(${page},0.96)`,
                    `rgba(${page},0.86)`,
                    `rgba(${page},0)`,
                ]}
                locations={[0, 0.62, 1]}
                style={[StyleSheet.absoluteFill, { bottom: -space.md }]}
            />
            <View
                pointerEvents="box-none"
                style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingTop: insets.top,
                    paddingHorizontal: space.md,
                }}
            >
                <View style={{ width: 52 }}>
                    {canGoBack ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Kembali"
                            onPress={() => {
                                tap();
                                onBack();
                            }}
                            style={({ pressed }) => ({
                                width: 44,
                                height: 44,
                                borderRadius: 22,
                                alignItems: 'center',
                                justifyContent: 'center',
                                opacity: pressed ? 0.6 : 1,
                                ...glassShadow(c),
                            })}
                        >
                            <GlassPane radius={22} />
                            <Ionicons
                                name="chevron-back"
                                size={23}
                                color={c.text}
                                style={{ marginLeft: -2 }}
                            />
                        </Pressable>
                    ) : null}
                </View>
                <Text
                    accessibilityRole="header"
                    numberOfLines={1}
                    style={{
                        flex: 1,
                        ...sf.uiBold,
                        fontSize: 17,
                        letterSpacing: -0.4,
                        textAlign: 'center',
                        color: c.text,
                    }}
                >
                    {title}
                </Text>
                <View style={{ width: 52, alignItems: 'flex-end' }}>
                    {right}
                </View>
            </View>
        </View>
    );
}

export function headerOptions(
    c: Palette,
): ComponentProps<typeof Stack>['screenOptions'] {
    return {
        header: ({ options, back, navigation }) => (
            <GlassHeader
                title={options.title ?? ''}
                canGoBack={!!back}
                onBack={() => navigation.goBack()}
                right={options.headerRight?.({
                    canGoBack: !!back,
                    tintColor: c.text,
                } as never)}
            />
        ),
        headerTransparent: true,
        headerShadowVisible: false,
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

const BAR_HEIGHT = 62;
const BAR_GAP = 10; // space under the floating bar
const BAR_PADDING = 4;

/**
 * Floating glass capsule at the bottom, as on iOS 26: the page bends and
 * shines through, the open tab sits in a quiet capsule. Icons have one
 * colour; the open one is filled.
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
                bottom: Math.max(insets.bottom, space.sm) + BAR_GAP / 2,
                alignItems: 'center',
            }}
        >
            <View
                accessibilityRole="tablist"
                style={{
                    flexDirection: 'row',
                    // Few tabs sit close together instead of being stretched.
                    width: '100%',
                    maxWidth: Math.min(tabs.length * 92, 430),
                    paddingHorizontal: BAR_PADDING,
                    height: BAR_HEIGHT,
                    alignItems: 'center',
                    borderRadius: BAR_HEIGHT / 2,
                    ...(tabs.length > 3
                        ? { alignSelf: 'center', width: '92%' }
                        : null),
                    ...glassShadow(c),
                }}
            >
                <GlassPane radius={BAR_HEIGHT / 2} />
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
                                height: BAR_HEIGHT - BAR_PADDING * 2,
                                borderRadius: BAR_HEIGHT / 2 - BAR_PADDING,
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                backgroundColor: focused
                                    ? c.dark
                                        ? 'rgba(255,255,255,0.13)'
                                        : 'rgba(0,0,0,0.07)'
                                    : 'transparent',
                                opacity: pressed ? 0.6 : 1,
                            })}
                        >
                            <Ionicons
                                name={focused ? tab.iconActive : tab.icon}
                                size={22}
                                color={c.text}
                            />
                            <Text
                                numberOfLines={1}
                                adjustsFontSizeToFit
                                minimumFontScale={0.8}
                                style={{
                                    ...(focused ? sf.uiBold : sf.ui),
                                    fontSize: 10.5,
                                    letterSpacing: -0.1,
                                    paddingHorizontal: 2,
                                    color: c.text,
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
            value={
                BAR_HEIGHT + BAR_GAP + Math.max(insets.bottom, space.sm) + 4
            }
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
 * Stack inside one tab. The tab's first screen shows its own large title;
 * screens opened from it get the glass header.
 */
export function TabStack({
    screen = 'index',
}: {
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
