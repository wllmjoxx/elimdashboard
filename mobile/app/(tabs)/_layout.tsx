import { AppTabs } from '@/components/navigation';

/** The Jemaat app, with the floating tab bar. */
export default function TabsLayout() {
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
                    name: '(renungan)',
                    title: 'Renungan',
                    icon: 'book-outline',
                    iconActive: 'book',
                },
                {
                    name: '(kegiatan)',
                    title: 'Kegiatan',
                    icon: 'calendar-outline',
                    iconActive: 'calendar',
                },
                {
                    name: '(doa)',
                    title: 'Doa',
                    icon: 'heart-outline',
                    iconActive: 'heart',
                },
                {
                    name: '(akun)',
                    title: 'Akun',
                    icon: 'person-circle-outline',
                    iconActive: 'person-circle',
                },
            ]}
        />
    );
}
