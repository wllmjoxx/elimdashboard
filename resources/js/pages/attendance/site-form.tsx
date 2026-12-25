import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, LocateFixed, MapPinned } from 'lucide-react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SiteMap } from '@/modules/attendance/site-map';
import type { Site } from '@/modules/attendance/types';

type Props = {
    site: Site | null;
    currentIp: string;
    defaults: { radius_m: number; max_accuracy_m: number };
};

/** Admin: pin one check-in site on the map, then back to the list. */
export default function AttendanceSiteForm({
    site,
    currentIp,
    defaults,
}: Props) {
    const form = useForm({
        name: site?.name ?? 'GGP Elim',
        latitude: site?.latitude ?? 0,
        longitude: site?.longitude ?? 0,
        radius_m: site?.radius_m ?? defaults.radius_m,
        max_accuracy_m: site?.max_accuracy_m ?? defaults.max_accuracy_m,
        wifi_ips: site?.wifi_ips ?? '',
        wifi_macs: site?.wifi_macs ?? '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (site) {
            form.put(`/admin/absensi/${site.id}`);
        } else {
            form.post('/admin/absensi');
        }
    };

    const here = () =>
        navigator.geolocation?.getCurrentPosition(
            (p) =>
                form.setData((d) => ({
                    ...d,
                    latitude: Number(p.coords.latitude.toFixed(7)),
                    longitude: Number(p.coords.longitude.toFixed(7)),
                })),
            undefined,
            { enableHighAccuracy: true },
        );

    const field = (
        key: 'latitude' | 'longitude' | 'radius_m' | 'max_accuracy_m',
        label: string,
    ) => (
        <div className="grid gap-1.5">
            <Label htmlFor={key}>{label}</Label>
            <Input
                id={key}
                type="number"
                step="any"
                value={form.data[key]}
                onChange={(e) => form.setData(key, Number(e.target.value))}
            />
            <InputError message={form.errors[key]} />
        </div>
    );

    const title = site ? `Ubah ${site.name}` : 'Lokasi baru';

    return (
        <>
            <Head title={title} />
            <form onSubmit={submit} className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MapPinned}
                    title={title}
                    description="Klik peta atau geser pin ke titik gereja."
                    actions={
                        <>
                            <Button asChild variant="ghost">
                                <Link href="/admin/absensi">
                                    <ArrowLeft />
                                    Kembali
                                </Link>
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Simpan lokasi
                            </Button>
                        </>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <div className="flex flex-col gap-3 panel p-3">
                        <SiteMap
                            latitude={form.data.latitude}
                            longitude={form.data.longitude}
                            radius={form.data.radius_m}
                            onChange={(latitude, longitude) =>
                                form.setData((d) => ({
                                    ...d,
                                    latitude,
                                    longitude,
                                }))
                            }
                        />
                        <Button
                            type="button"
                            variant="outline"
                            className="self-start"
                            onClick={here}
                        >
                            <LocateFixed />
                            Pakai lokasi saya sekarang
                        </Button>
                    </div>

                    <div className="flex flex-col gap-4 panel p-5">
                        <div className="grid gap-1.5">
                            <Label htmlFor="name">Nama</Label>
                            <Input
                                id="name"
                                value={form.data.name}
                                onChange={(e) =>
                                    form.setData('name', e.target.value)
                                }
                            />
                            <InputError message={form.errors.name} />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {field('latitude', 'Latitude')}
                            {field('longitude', 'Longitude')}
                            {field('radius_m', 'Radius (m)')}
                            {field('max_accuracy_m', 'Akurasi GPS min. (m)')}
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="wifi_macs">
                                MAC router WiFi gereja
                            </Label>
                            <textarea
                                id="wifi_macs"
                                rows={3}
                                placeholder="a4:2b:b0:12:34:56"
                                value={form.data.wifi_macs}
                                onChange={(e) =>
                                    form.setData('wifi_macs', e.target.value)
                                }
                                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                            />
                            <InputError message={form.errors.wifi_macs} />
                            <p className="text-xs text-muted-foreground">
                                Untuk absen lewat aplikasi. Satu per baris; bisa
                                diambil otomatis dari aplikasi di Lokasi absen.
                            </p>
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="wifi_ips">
                                IP publik WiFi gereja
                            </Label>
                            <textarea
                                id="wifi_ips"
                                rows={4}
                                value={form.data.wifi_ips}
                                onChange={(e) =>
                                    form.setData('wifi_ips', e.target.value)
                                }
                                className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                            />
                            <InputError message={form.errors.wifi_ips} />
                            <p className="text-xs text-muted-foreground">
                                Untuk absen lewat website. IP Anda sekarang:{' '}
                                <code>{currentIp}</code>
                            </p>
                        </div>
                    </div>
                </div>
            </form>
        </>
    );
}

AttendanceSiteForm.layout = {
    breadcrumbs: [
        { title: 'Lokasi Absen', href: '/admin/absensi' },
        { title: 'Pin lokasi', href: '#' },
    ],
};
