import { Head } from '@inertiajs/react';
import { GoogleMark } from '@/components/google-button';

/** Asked before the most sensitive pages of Pengaturan open. */
export default function GoogleConfirm({
    back,
    email,
}: {
    back: string;
    email: string;
}) {
    return (
        <>
            <Head title="Konfirmasi" />
            <div className="flex flex-col items-center gap-5 !py-14 text-center">
                <div>
                    <h1 className="text-lg font-semibold">
                        Konfirmasi dengan Google
                    </h1>
                    <p className="mt-1 text-sm break-all text-muted-foreground">
                        {email}
                    </p>
                </div>
                {/* A real page load: it leaves for Google. */}
                <a
                    href={`/login/google/konfirmasi?back=${encodeURIComponent(back)}`}
                    className="inline-flex h-11 items-center gap-3 rounded-full border border-foreground/15 bg-white px-6 text-sm font-semibold text-[#1f1f1f] transition-colors hover:bg-[#f3f3f5] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                    <GoogleMark className="size-5" />
                    Lanjut dengan Google
                </a>
            </div>
        </>
    );
}
