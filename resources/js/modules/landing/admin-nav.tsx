import { usePage } from '@inertiajs/react';
import { ExternalLink } from 'lucide-react';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { home } from '@/routes';
import { index } from '@/routes/landing';
import { index as media } from '@/routes/landing/media';
import { edit as segments } from '@/routes/landing/segments';
import { index as schedule } from '@/routes/landing/schedule';

const items = [
    { label: 'Tata letak & konten', href: index.url() },
    { label: 'Video & Live', href: media.url() },
    { label: 'Segmen & Galeri', href: segments.url() },
    { label: 'Jadwal ibadah', href: schedule.url() },
];

/** Tabs shared by the landing admin pages. */
export function LandingAdminNav() {
    const { url } = usePage();
    const path = url.split('?')[0];

    const current =
        items.slice(1).find((item) => path.startsWith(item.href)) ?? items[0];

    return (
        <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
                <SegmentedTabs
                    aria-label="Pengaturan landing page"
                    value={current.href}
                    tabs={items.map((item) => ({
                        key: item.href,
                        title: item.label,
                        href: item.href,
                    }))}
                />
            </div>
            <a
                href={home.url()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
                <span className="max-sm:sr-only">Lihat situs</span>
                <ExternalLink className="size-4" />
            </a>
        </div>
    );
}
