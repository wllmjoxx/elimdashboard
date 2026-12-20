import { Stack } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import type { AndroidSymbol } from 'expo-symbols';
import type { ComponentProps } from 'react';
import type { SFSymbol } from 'sf-symbols-typescript';

import { isIOS, type Palette, usePalette } from '@/theme';

/**
 * Header options shared by every stack: the system header of each phone
 * (iOS bar with large titles where asked, Material top app bar on Android).
 */
export function headerOptions(
    c: Palette,
): ComponentProps<typeof Stack>['screenOptions'] {
    return {
        headerTintColor: isIOS ? c.flame : c.text,
        headerTitleStyle: { color: c.text },
        headerLargeTitleStyle: { color: c.text },
        headerStyle: { backgroundColor: c.background },
        headerShadowVisible: !isIOS ? false : undefined,
        headerLargeTitleShadowVisible: false,
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: c.background },
    };
}

export type AppTab = {
    /** Route group of the tab, e.g. "(beranda)". */
    name: string;
    title: string;
    sf: SFSymbol;
    sfSelected: SFSymbol;
    md: AndroidSymbol;
};

/**
 * The phone's own tab bar: UITabBar on iPhone, Material navigation bar on
 * Android.
 */
export function AppTabs({ tabs }: { tabs: AppTab[] }) {
    const c = usePalette();

    return (
        <NativeTabs
            tintColor={c.flame}
            backgroundColor={isIOS ? undefined : c.card}
            indicatorColor={isIOS ? undefined : c.fill}
            iconColor={
                isIOS ? undefined : { default: c.muted, selected: c.text }
            }
            labelStyle={
                isIOS
                    ? undefined
                    : {
                          default: { color: c.muted },
                          selected: { color: c.text },
                      }
            }
        >
            {tabs.map((tab) => (
                <NativeTabs.Trigger key={tab.name} name={tab.name}>
                    <NativeTabs.Trigger.Icon
                        sf={{ default: tab.sf, selected: tab.sfSelected }}
                        md={tab.md}
                    />
                    <NativeTabs.Trigger.Label>
                        {tab.title}
                    </NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
            ))}
        </NativeTabs>
    );
}

/**
 * Stack inside one tab, so the tab gets the system header with a large
 * title on iPhone.
 */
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
            <Stack.Screen
                name={screen}
                options={{ title, headerLargeTitle: isIOS }}
            />
        </Stack>
    );
}
