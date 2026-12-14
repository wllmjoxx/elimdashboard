import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { usePalette } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;

const tabs: { name: string; title: string; icon: Icon }[] = [
    { name: 'index', title: 'Beranda', icon: 'people-outline' },
    { name: 'jadwal', title: 'Jadwal', icon: 'calendar-outline' },
    { name: 'absen', title: 'Absen', icon: 'location-outline' },
    { name: 'kotak-masuk', title: 'Notifikasi', icon: 'notifications-outline' },
    { name: 'profil', title: 'Profil', icon: 'id-card-outline' },
];

/**
 * The Pelayanan portal: its own tabs, apart from the Jemaat app.
 */
export default function ServiceTabsLayout() {
    const c = usePalette();

    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: c.flame,
                tabBarInactiveTintColor: c.muted,
                tabBarStyle: {
                    backgroundColor: c.card,
                    borderTopColor: c.border,
                },
                headerStyle: { backgroundColor: c.background },
                headerTintColor: c.text,
                headerTitleStyle: { fontWeight: '900' },
                headerShadowVisible: false,
            }}
        >
            {tabs.map((tab) => (
                <Tabs.Screen
                    key={tab.name}
                    name={tab.name}
                    options={{
                        title: tab.name === 'index' ? 'Pelayanan' : tab.title,
                        tabBarLabel: tab.title,
                        tabBarIcon: ({ color, size }) => (
                            <Ionicons
                                name={tab.icon}
                                color={color as string}
                                size={size}
                            />
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
}
