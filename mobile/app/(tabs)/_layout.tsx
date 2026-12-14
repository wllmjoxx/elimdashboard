import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { usePalette } from '@/theme';

type Icon = keyof typeof Ionicons.glyphMap;

const tabs: { name: string; title: string; icon: Icon }[] = [
    { name: 'index', title: 'Beranda', icon: 'home-outline' },
    { name: 'renungan', title: 'Renungan', icon: 'book-outline' },
    { name: 'kegiatan', title: 'Kegiatan', icon: 'calendar-outline' },
    { name: 'doa', title: 'Doa', icon: 'heart-outline' },
    { name: 'akun', title: 'Akun', icon: 'person-circle-outline' },
];

export default function TabsLayout() {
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
                        title: tab.name === 'index' ? 'GGP Elim' : tab.title,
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
