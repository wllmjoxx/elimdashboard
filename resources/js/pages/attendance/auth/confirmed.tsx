import { Head, Link } from '@inertiajs/react';

/** Landing of the "Siap bertugas" button in the reminder email. */
export default function Confirmed({
    duty,
    arriveBy,
}: {
    duty: string;
    arriveBy: string;
}) {
    return (
        <>
            <Head title="Siap bertugas" />
            <div className="flex flex-col gap-4 text-center">
                <p>
                    Terima kasih! Anda tercatat siap bertugas sebagai{' '}
                    <strong>{duty}</strong>.
                </p>
                <p className="text-sm text-muted-foreground">
                    Harus tiba pukul {arriveBy}. Pengingat untuk tugas ini
                    berhenti.
                </p>
                <Link href="/pelayanan/absen" className="text-sm underline">
                    Buka halaman absen
                </Link>
            </div>
        </>
    );
}

Confirmed.layout = {
    title: 'Siap bertugas',
    description: 'Tuhan Yesus memberkati pelayanan Anda.',
};
