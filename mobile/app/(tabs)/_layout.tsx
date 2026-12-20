import { AppTabs } from '@/components/navigation';

/** The Jemaat app: the phone's own tab bar. */
export default function TabsLayout() {
    return (
        <AppTabs
            tabs={[
                {
                    name: '(beranda)',
                    title: 'Beranda',
                    sf: 'house',
                    sfSelected: 'house.fill',
                    md: 'home',
                },
                {
                    name: '(renungan)',
                    title: 'Renungan',
                    sf: 'book',
                    sfSelected: 'book.fill',
                    md: 'menu_book',
                },
                {
                    name: '(kegiatan)',
                    title: 'Kegiatan',
                    sf: 'calendar',
                    sfSelected: 'calendar',
                    md: 'calendar_month',
                },
                {
                    name: '(doa)',
                    title: 'Doa',
                    sf: 'heart',
                    sfSelected: 'heart.fill',
                    md: 'favorite',
                },
                {
                    name: '(akun)',
                    title: 'Akun',
                    sf: 'person.crop.circle',
                    sfSelected: 'person.crop.circle.fill',
                    md: 'account_circle',
                },
            ]}
        />
    );
}
