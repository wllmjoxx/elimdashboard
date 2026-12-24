import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Landing of the "Siap bertugas" button in the reminder email. The link
 * only opens this page; the answer is saved when the button is pressed.
 */
export default function Confirmed({
    duty,
    arriveBy,
    confirmed,
}: {
    duty: string;
    arriveBy: string;
    confirmed: boolean;
}) {
    const [processing, setProcessing] = useState(false);

    return (
        <>
            <Head title="Siap bertugas" />
            <div className="flex flex-col gap-4 text-center">
                {confirmed ? (
                    <>
                        <p>
                            Terima kasih! Anda tercatat siap bertugas sebagai{' '}
                            <strong>{duty}</strong>.
                        </p>
                        <p className="text-sm text-muted-foreground">
                            Harus tiba pukul {arriveBy}. Pengingat untuk tugas
                            ini berhenti.
                        </p>
                        <Link
                            href="/pelayanan/absen"
                            className="text-sm underline"
                        >
                            Buka halaman absen
                        </Link>
                    </>
                ) : (
                    <>
                        <p>
                            Anda dijadwalkan bertugas sebagai{' '}
                            <strong>{duty}</strong>. Harus tiba pukul {arriveBy}
                            .
                        </p>
                        <Button
                            disabled={processing}
                            onClick={() =>
                                router.post(
                                    window.location.href,
                                    {},
                                    {
                                        onStart: () => setProcessing(true),
                                        onFinish: () => setProcessing(false),
                                    },
                                )
                            }
                        >
                            {processing ? 'Menyimpan…' : 'Saya siap bertugas'}
                        </Button>
                    </>
                )}
            </div>
        </>
    );
}

Confirmed.layout = {
    title: 'Siap bertugas',
    description: 'Tuhan Yesus memberkati pelayanan Anda.',
};
