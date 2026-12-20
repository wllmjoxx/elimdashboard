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
                    sf: 'person.2',
                    sfSelected: 'person.2.fill',
                    md: 'groups',
                },
                {
                    name: '(jadwal)',
                    title: 'Jadwal',
                    sf: 'calendar',
                    sfSelected: 'calendar',
                    md: 'calendar_month',
                },
                {
                    name: '(absen)',
                    title: 'Absen',
                    sf: 'location',
                    sfSelected: 'location.fill',
                    md: 'location_on',
                },
                {
                    name: '(kotak-masuk)',
                    title: 'Notifikasi',
                    sf: 'bell',
                    sfSelected: 'bell.fill',
                    md: 'notifications',
                },
                {
                    name: '(profil)',
                    title: 'Profil',
                    sf: 'person.text.rectangle',
                    sfSelected: 'person.text.rectangle.fill',
                    md: 'badge',
                },
            ]}
        />
    );
}
