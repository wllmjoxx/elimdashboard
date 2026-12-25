import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';

export default function AnalyticsIndex() {
    return (
        <>
            <Head title="Statistik Pengunjung" />
            <div className="flex flex-1 flex-col gap-4 p-4">
                <Heading
                    title="Statistik Pengunjung"
                    description="Modul ini belum dibangun."
                />
            </div>
        </>
    );
}

AnalyticsIndex.layout = {
    breadcrumbs: [{ title: 'Statistik Pengunjung', href: '/admin/analytics' }],
};
