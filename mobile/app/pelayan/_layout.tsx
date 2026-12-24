import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { AppTabs } from '@/components/navigation';
import { NotificationFlyer, useInbox } from '@/components/notification-flyer';

/**
 * The Pelayanan portal: its own tabs, apart from the Jemaat app.
 */
export default function ServiceTabsLayout() {
    const inbox = useInbox();
    const [flying, setFlying] = useState(0);
    const onLanded = useCallback((count: number) => setFlying(count), []);
    // Counted only once the banner has flown into the tab.
    const unread = Math.max(0, (inbox.data?.unread ?? 0) - flying);

    return (
        <View style={{ flex: 1 }}>
            <AppTabs
                tabs={[
                    {
                        name: '(beranda)',
                        title: 'Beranda',
                        icon: 'people-outline',
                        iconActive: 'people',
                    },
                    {
                        name: '(jadwal)',
                        title: 'Jadwal',
                        icon: 'calendar-outline',
                        iconActive: 'calendar',
                    },
                    {
                        name: '(absen)',
                        title: 'Absen',
                        icon: 'location-outline',
                        iconActive: 'location',
                    },
                    {
                        name: '(kotak-masuk)',
                        title: 'Notifikasi',
                        icon: 'notifications-outline',
                        iconActive: 'notifications',
                        badge: unread,
                    },
                    {
                        name: '(profil)',
                        title: 'Profil',
                        icon: 'id-card-outline',
                        iconActive: 'id-card',
                    },
                ]}
            />
            <NotificationFlyer tabIndex={3} tabCount={5} onLanded={onLanded} />
        </View>
    );
}
