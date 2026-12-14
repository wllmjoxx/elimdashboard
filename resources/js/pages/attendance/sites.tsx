import { Head, router, useForm } from '@inertiajs/react';
import { LocateFixed, Trash2 } from 'lucide-react';
import type { FormEvent } from 'react';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SiteMap } from '@/modules/attendance/site-map';

type Site = {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    radius_m: number;
    max_accuracy_m: number;
    wifi_ips: string;
};

type Props = {
    sites: Site[];
    currentIp: string;
    defaults: { radius_m: number; max_accuracy_m: number };
    flash: string | null;
};

/** Admin: where check-in counts (church location and WiFi). */
export default function AttendanceSites({
    sites,
    currentIp,
    defaults,
    flash,
}: Props) {
    return (
        <>
            <Head title="Lokasi Absen" />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <Heading
                    title="Lokasi Absen"
                    description="Absen sah jika petugas berada dalam radius dari titik ini (GPS cukup akurat) atau tersambung ke WiFi gereja (IP publik)."
                />
                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}
                <p className="text-sm text-muted-foreground">
                    IP publik Anda sekarang: <code>{currentIp}</code>. Buka
                    halaman ini dari WiFi gereja untuk melihat IP-nya.
                </p>
                <div className="grid gap-6 lg:grid-cols-2">
                    {sites.map((site) => (
                        <SiteForm key={site.id} site={site} />
                    ))}
                    <SiteForm
                        site={{
                            id: 0,
                            name: 'GGP Elim',
                            latitude: 0,
                            longitude: 0,
                            wifi_ips: '',
                            ...defaults,
                        }}
                    />
                </div>
            </div>
        </>
    );
}

AttendanceSites.layout = {
    breadcrumbs: [{ title: 'Lokasi Absen', href: '/admin/absensi' }],
};

function SiteForm({ site }: { site: Site }) {
    const isNew = site.id === 0;
    const form = useForm({ ...site });

    const submit = (e: FormEvent) => {
        e.preventDefault();

        if (isNew) {
            form.post('/admin/absensi', { preserveScroll: true });
        } else {
            form.put(`/admin/absensi/${site.id}`, { preserveScroll: true });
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
        <div className="grid gap-1">
            <Label htmlFor={`${key}-${site.id}`}>{label}</Label>
            <Input
                id={`${key}-${site.id}`}
                type="number"
                step="any"
                value={form.data[key]}
                onChange={(e) => form.setData(key, Number(e.target.value))}
            />
            <InputError message={form.errors[key]} />
        </div>
    );

    return (
        <form
            onSubmit={submit}
            className="flex flex-col gap-4 rounded-xl border p-5"
        >
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">
                    {isNew ? 'Lokasi baru' : site.name}
                </h2>
                {!isNew && (
                    <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label="Hapus lokasi"
                        onClick={() =>
                            window.confirm(`Hapus lokasi ${site.name}?`) &&
                            router.delete(`/admin/absensi/${site.id}`, {
                                preserveScroll: true,
                            })
                        }
                    >
                        <Trash2 />
                    </Button>
                )}
            </div>
            <div className="grid gap-1">
                <Label htmlFor={`name-${site.id}`}>Nama</Label>
                <Input
                    id={`name-${site.id}`}
                    value={form.data.name}
                    onChange={(e) => form.setData('name', e.target.value)}
                />
                <InputError message={form.errors.name} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
                {field('latitude', 'Latitude')}
                {field('longitude', 'Longitude')}
                {field('radius_m', 'Radius (m)')}
                {field('max_accuracy_m', 'Akurasi GPS minimal (m)')}
            </div>
            <SiteMap
                latitude={form.data.latitude}
                longitude={form.data.longitude}
                radius={form.data.radius_m}
                onChange={(latitude, longitude) =>
                    form.setData((d) => ({ ...d, latitude, longitude }))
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
            <div className="grid gap-1">
                <Label htmlFor={`ips-${site.id}`}>
                    IP publik WiFi gereja (satu per baris)
                </Label>
                <textarea
                    id={`ips-${site.id}`}
                    rows={3}
                    value={form.data.wifi_ips}
                    onChange={(e) => form.setData('wifi_ips', e.target.value)}
                    className="rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                />
                <InputError message={form.errors.wifi_ips} />
            </div>
            <Button
                type="submit"
                className="self-start"
                disabled={form.processing}
            >
                Simpan
            </Button>
        </form>
    );
}
