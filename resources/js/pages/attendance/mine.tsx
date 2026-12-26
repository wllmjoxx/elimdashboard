import { Head, router } from '@inertiajs/react';
import { CheckCircle2, ClipboardPen, MapPinCheck } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { AttendanceRow } from '@/modules/attendance/types';
import { ManualRequestDialog } from '@/modules/attendance/manual-requests';
import { statusClass } from '@/modules/attendance/types';

type Props = { duties: AttendanceRow[] };

/**
 * "Konfirmasi hadir" and check-in. Check-in uses the browser's location; the
 * church WiFi also counts.
 */
export default function MyAttendance({ duties }: Props) {
    const [busy, setBusy] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [asking, setAsking] = useState<AttendanceRow | null>(null);

    const checkIn = (duty: AttendanceRow) => {
        setBusy(duty.assignmentId);
        setError(null);
        const send = (coords?: GeolocationCoordinates) =>
            router.post(
                `/pelayanan/absen/${duty.assignmentId}`,
                coords
                    ? {
                          latitude: coords.latitude,
                          longitude: coords.longitude,
                          accuracy: coords.accuracy,
                      }
                    : {},
                {
                    preserveScroll: true,
                    onError: (errors) =>
                        setError(
                            errors.location ??
                                errors.assignment ??
                                'Absen gagal.',
                        ),
                    onFinish: () => setBusy(null),
                },
            );

        if (!navigator.geolocation) {
            send();

            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => send(position.coords),
            () => send(),
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    };

    return (
        <>
            <Head title="Absen" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={MapPinCheck}
                    title="Absen"
                    description="Absen dibuka 1 jam sebelum jam tiba, di gereja atau lewat WiFi gereja."
                />
                {error && (
                    <p
                        role="alert"
                        className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm"
                    >
                        {error}
                    </p>
                )}
                {duties.length === 0 && (
                    <EmptyState
                        icon={MapPinCheck}
                        title="Belum ada tugas"
                        description="Tidak ada tugas dalam dua minggu ke depan."
                    />
                )}
                <ul className="grid gap-4 md:grid-cols-2">
                    {duties.map((duty) => (
                        <li
                            key={duty.assignmentId}
                            className="flex flex-col gap-3 panel rounded-[1.25rem] p-5"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <p className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                                        {duty.dateLabel}
                                    </p>
                                    <p className="font-display text-xl font-black tracking-tight">
                                        {duty.position}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {duty.team} · {duty.event}{' '}
                                        {duty.startsAt}
                                    </p>
                                </div>
                                <span
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-xs font-medium',
                                        statusClass[duty.status],
                                    )}
                                >
                                    {duty.statusLabel}
                                </span>
                            </div>
                            <p className="text-sm">
                                Harus tiba <strong>{duty.arriveBy}</strong> ·
                                absen dibuka {duty.opensAt}
                                {duty.checkin &&
                                    ` · absen ${duty.checkin.time} (${duty.checkin.method === 'wifi' ? 'WiFi' : duty.checkin.method === 'gps' ? 'GPS' : 'manual'})`}
                            </p>
                            {duty.request?.status === 'rejected' && (
                                <p className="text-sm text-muted-foreground">
                                    Absen manual ditolak: {duty.request.note}
                                </p>
                            )}
                            <div className="flex flex-wrap gap-2">
                                {duty.canConfirm ? (
                                    <Button
                                        variant="outline"
                                        onClick={() =>
                                            router.post(
                                                `/pelayanan/absen/${duty.assignmentId}/siap`,
                                                {},
                                                { preserveScroll: true },
                                            )
                                        }
                                    >
                                        <CheckCircle2 />
                                        Konfirmasi hadir
                                    </Button>
                                ) : (
                                    duty.confirmed && (
                                        <span className="text-sm font-medium text-foreground">
                                            ✓ Akan hadir
                                        </span>
                                    )
                                )}
                                {duty.canRequest && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setAsking(duty)}
                                    >
                                        <ClipboardPen />
                                        Ajukan absen manual
                                    </Button>
                                )}
                                {duty.canCheckIn && (
                                    <Button
                                        disabled={busy === duty.assignmentId}
                                        onClick={() => checkIn(duty)}
                                    >
                                        <MapPinCheck />
                                        {busy === duty.assignmentId
                                            ? 'Mencari lokasi…'
                                            : 'Absen'}
                                    </Button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>
                {asking && (
                    <ManualRequestDialog
                        duty={asking}
                        onClose={() => setAsking(null)}
                    />
                )}
            </div>
        </>
    );
}

MyAttendance.layout = {
    breadcrumbs: [
        { title: 'Beranda Pelayanan', href: '/pelayanan' },
        { title: 'Absen', href: '/pelayanan/absen' },
    ],
};
