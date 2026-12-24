import { AppTabs } from '@/components/navigation';

/**
 * Staf mode: the admin dashboard, one tab per big group of the website's
 * admin menu. Pengaturan opens from the gear at the top.
 */
export default function StaffLayout() {
    return (
        <AppTabs
            tabs={[
                {
                    name: '(dasbor)',
                    title: 'Dasbor',
                    icon: 'grid-outline',
                    iconActive: 'grid',
                },
                {
                    name: '(konten)',
                    title: 'Konten',
                    icon: 'newspaper-outline',
                    iconActive: 'newspaper',
                },
                {
                    name: '(pelayanan)',
                    title: 'Pelayanan',
                    icon: 'people-outline',
                    iconActive: 'people',
                },
                {
                    name: '(administrasi)',
                    title: 'Administrasi',
                    icon: 'briefcase-outline',
                    iconActive: 'briefcase',
                },
            ]}
        />
    );
}
