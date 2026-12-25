import { AppTabs } from '@/components/navigation';

/**
 * The Pelayanan access: own schedule and attendance. Notifications and the
 * account are at the top of every page.
 */
export default function ServiceTabsLayout() {
    return (
        <AppTabs
            tabs={[
                {
                    name: '(beranda)',
                    title: 'Beranda',
                    icon: 'home-outline',
                    iconActive: 'home',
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
            ]}
        />
    );
}
