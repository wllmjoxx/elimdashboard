import { Head, Link, router } from '@inertiajs/react';
import { MapPin, Pencil, Plus, Trash2, Wifi } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import type { Site } from '@/modules/attendance/types';

type Props = {
    sites: Site[];
    currentIp: string;
    flash: string | null;
};

/** Admin: where check-in counts (church location and WiFi). */
export default function AttendanceSites({ sites, currentIp, flash }: Props) {
    const add = (
        <Button asChild>
            <Link href="/admin/absensi/baru">
                <Plus />
                Tambah lokasi
            </Link>
        </Button>
    );

    const remove = (site: Site) =>
        window.confirm(`Hapus lokasi ${site.name}?`) &&
        router.delete(`/admin/absensi/${site.id}`, { preserveScroll: true });

    return (
        <>
            <Head title="Lokasi Absen" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MapPin}
                    title="Lokasi Absen"
                    description="Titik gereja dan WiFi yang dipakai untuk absen."
                    actions={sites.length > 0 && add}
                />
                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {sites.length === 0 ? (
                    <EmptyState
                        icon={MapPin}
                        title="Belum ada lokasi absen"
                        description="Tandai titik gereja di peta."
                        action={add}
                    />
                ) : (
                    <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {sites.map((site) => (
                            <li
                                key={site.id}
                                className="flex flex-col gap-4 panel p-5"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-flame/15 text-flame">
                                            <MapPin className="size-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold">
                                                {site.name}
                                            </p>
                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                {site.latitude.toFixed(5)},{' '}
                                                {site.longitude.toFixed(5)}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0">
                                        <Button
                                            asChild
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Ubah ${site.name}`}
                                        >
                                            <Link
                                                href={`/admin/absensi/${site.id}/ubah`}
                                            >
                                                <Pencil />
                                            </Link>
                                        </Button>
                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            aria-label={`Hapus ${site.name}`}
                                            onClick={() => remove(site)}
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                </div>
                                <dl className="grid grid-cols-2 gap-3 text-sm">
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Radius
                                        </dt>
                                        <dd className="font-medium">
                                            {site.radius_m} m
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-xs text-muted-foreground">
                                            Akurasi GPS minimal
                                        </dt>
                                        <dd className="font-medium">
                                            {site.max_accuracy_m} m
                                        </dd>
                                    </div>
                                </dl>
                                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Wifi className="size-4" />
                                    {[
                                        site.wifi_macs &&
                                            `${site.wifi_macs.split('\n').length} router`,
                                        site.wifi_ips &&
                                            `${site.wifi_ips.split('\n').length} IP`,
                                    ]
                                        .filter(Boolean)
                                        .join(', ') || 'Tanpa WiFi gereja'}
                                </p>
                            </li>
                        ))}
                    </ul>
                )}

                <p className="text-sm text-muted-foreground">
                    IP publik Anda sekarang: <code>{currentIp}</code>. Buka
                    halaman ini dari WiFi gereja untuk melihat IP-nya.
                </p>
            </div>
        </>
    );
}

AttendanceSites.layout = {
    breadcrumbs: [{ title: 'Lokasi Absen', href: '/admin/absensi' }],
};
