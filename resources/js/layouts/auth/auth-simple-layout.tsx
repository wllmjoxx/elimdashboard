import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

function Wordmark() {
    return (
        <span className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-full border border-band-line">
                <AppLogoIcon className="size-6 fill-flame" />
            </span>
            <span className="flex flex-col text-left leading-none">
                <span className="font-display text-lg font-extrabold tracking-wide">
                    GGP ELIM
                </span>
                <span className="mt-1 font-condensed text-[10px] tracking-[0.24em] text-band-muted">
                    RUMAH KASIH KARUNIA
                </span>
            </span>
        </span>
    );
}

/**
 * Sign-in, registration and password pages: the church's grainy band with
 * the welcome on the left and the form on a white card on the right.
 */
export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="grain relative isolate flex min-h-svh overflow-hidden bg-ember">
            <div
                aria-hidden="true"
                className="absolute bottom-8 left-6 hidden h-28 w-52 border-r border-b border-band-line bg-[linear-gradient(var(--band-line)_1px,transparent_1px),linear-gradient(90deg,var(--band-line)_1px,transparent_1px)] bg-[size:22px_20px] lg:block"
            />

            <div className="relative mx-auto grid w-full max-w-6xl content-center items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-16 lg:px-10">
                <div className="hidden text-band-fg lg:block">
                    <Link
                        href={home()}
                        aria-label="GGP Elim, ke Beranda"
                        className="inline-block focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none"
                    >
                        <Wordmark />
                    </Link>
                    <p className="mt-16 font-condensed text-sm tracking-[0.32em] text-band-accent uppercase">
                        Gereja Gerakan Pentakosta · Ciputat
                    </p>
                    <p className="mt-4 font-display text-7xl leading-[0.9] font-black tracking-[-0.045em] [text-shadow:var(--band-glow)] xl:text-8xl">
                        Selamat Datang
                    </p>
                    <p className="mt-4 font-condensed text-2xl tracking-wide">
                        di GGP ELIM Rumah Kasih Karunia
                    </p>
                </div>

                <div className="w-full">
                    <div className="mb-6 flex items-center justify-between text-band-fg">
                        <Link
                            href={home()}
                            aria-label="GGP Elim, ke Beranda"
                            className="lg:hidden"
                        >
                            <Wordmark />
                        </Link>
                        <Link
                            href={home()}
                            className="ml-auto inline-flex items-center gap-1.5 font-condensed text-xs tracking-[0.2em] text-band-muted uppercase hover:text-band-fg"
                        >
                            <ArrowLeft className="size-3.5" />
                            Beranda
                        </Link>
                    </div>

                    {/* Form card in the style of a social network's sign-in:
                        white, tall fields with the hint inside, a full-width
                        main button and a centred header over a hairline. */}
                    <div className="relative z-10 rounded-lg bg-white p-4 text-[#1c1e21] shadow-[0_2px_4px_rgba(0,0,0,0.1),0_8px_16px_rgba(0,0,0,0.1)] [--background:#fff] [--color-background:#fff] sm:p-5 dark:bg-[#242526] dark:text-[#e4e6eb] dark:[--background:#242526] dark:[--color-background:#242526] dark:[--color-input:#5c5e61] dark:[--input:#5c5e61] [&_[data-slot=input]]:h-[52px] [&_[data-slot=input]]:rounded-md [&_[data-slot=input]]:border-[#dddfe2] [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:px-4 [&_[data-slot=input]]:text-[17px] [&_[data-slot=input]]:shadow-none dark:[&_[data-slot=input]]:border-[#3e4042] dark:[&_[data-slot=input]]:bg-[#3a3b3c] [&_button[type=submit][data-slot=button]]:h-12 [&_button[type=submit][data-slot=button]]:rounded-md [&_button[type=submit][data-slot=button]]:bg-flame [&_button[type=submit][data-slot=button]]:text-xl [&_button[type=submit][data-slot=button]]:font-bold [&_button[type=submit][data-slot=button]]:text-white [&_button[type=submit][data-slot=button]]:hover:bg-flame-strong">
                        {title && (
                            <div className="-mx-4 mb-4 border-b border-[#dadde1] px-4 pb-3 text-center sm:-mx-5 sm:px-5 dark:border-[#3e4042]">
                                <h1 className="text-2xl leading-8 font-bold text-balance">
                                    {title}
                                </h1>
                                {description && (
                                    <p className="mt-1 text-[15px] text-[#606770] dark:text-[#b0b3b8]">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
