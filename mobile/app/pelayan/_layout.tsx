import { AppTabs } from '@/components/navigation';

/**
 * The Pelayanan portal: its own tabs, apart from the Jemaat app.
 */
export default function ServiceTabsLayout() {
    return (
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
                },
                {
                    name: '(profil)',
                    title: 'Profil',
                    icon: 'id-card-outline',
                    iconActive: 'id-card',
                },
            ]}
        />
    );
}
