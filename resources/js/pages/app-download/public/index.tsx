import { Head } from '@inertiajs/react';
import { Download, Smartphone, TabletSmartphone } from 'lucide-react';
import { publicButton } from '@/layouts/public-layout';
import { PageHero, Panel } from '@/modules/landing/components';
import { nav } from '@/modules/landing/nav';
import { Reveal } from '@/modules/landing/reveal';
import { SiteFooter } from '@/modules/landing/site-footer';
import { download } from '@/routes/app-download/public';

type Props = {
    release: {
        version: string;
        notes: string | null;
        sizeMb: number;
        updatedAt: string;
    } | null;
};

function Steps({ steps }: { steps: string[] }) {
    return (
        <ol className="grid gap-3 text-sm">
            {steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                    <span className="grid size-6 shrink-0 place-items-center border border-foreground/20 font-condensed text-xs">
                        {index + 1}
                    </span>
                    <span className="pt-0.5">{step}</span>
                </li>
            ))}
        </ol>
    );
}

/** "Aplikasi": the Android app to download, the website for iPhone. */
export default function AppDownloadPublic({ release }: Props) {
    return (
        <>
            <Head title="Aplikasi HP" />

            <PageHero
                eyebrow="Aplikasi HP"
                title="GGP Elim di genggaman"
                description="Renungan, jadwal pelayanan, absen, dan pokok doa langsung dari HP Anda. Masuk dengan akun website GGP Elim."
            >
                {release && (
                    <div className="mt-8 flex flex-wrap items-center gap-4">
                        <a href={download.url()} className={publicButton.solid}>
                            <Download className="size-4" />
                            Unduh untuk Android
                        </a>
                        <p className="text-sm text-band-muted">
                            Versi {release.version} · {release.sizeMb} MB ·
                            Android 7.0 ke atas
                        </p>
                    </div>
                )}
            </PageHero>

            <section className="px-4 py-16 sm:px-6 sm:py-24 lg:px-10">
                <Reveal className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-2">
                    <Panel className="flex flex-col gap-6 p-6 sm:p-10">
                        <div className="flex items-center gap-3">
                            <Smartphone className="size-6 text-flame-strong" />
                            <p className="font-condensed text-sm tracking-[0.3em] text-muted-foreground uppercase">
                                Android
                            </p>
                        </div>
                        <h2 className="font-display text-3xl leading-tight font-black tracking-tight sm:text-4xl">
                            Pasang aplikasinya
                        </h2>
                        {release ? (
                            <>
                                <Steps
                                    steps={[
                                        'Ketuk Unduh untuk Android dari HP Anda.',
                                        'Buka file yang terunduh, lalu pilih Pasang.',
                                        'Bila HP meminta izin "Instal aplikasi tidak dikenal", izinkan untuk browser Anda.',
                                        'Buka GGP Elim, lalu masuk dengan email dan password akun website.',
                                    ]}
                                />
                                {release.notes && (
                                    <div className="border-t border-foreground/10 pt-4">
                                        <p className="font-condensed text-xs tracking-[0.24em] text-muted-foreground uppercase">
                                            Yang baru di versi {release.version}
                                        </p>
                                        <p className="mt-2 text-sm whitespace-pre-line">
                                            {release.notes}
                                        </p>
                                    </div>
                                )}
                                <a
                                    href={download.url()}
                                    className="inline-flex items-center gap-2 self-start bg-foreground px-5 py-3 text-[13px] font-semibold tracking-[0.12em] text-background uppercase transition-opacity hover:opacity-85"
                                >
                                    <Download className="size-4" />
                                    Unduh APK
                                </a>
                                <p className="text-xs text-muted-foreground">
                                    Butuh Android 7.0 atau lebih baru. Saat ada
                                    versi baru, aplikasi menawarkan pembaruan
                                    sendiri. Data dan login Anda tetap
                                    tersimpan.
                                </p>
                            </>
                        ) : (
                            <p className="text-muted-foreground">
                                Aplikasi Android sedang disiapkan. Silakan
                                kembali lagi nanti.
                            </p>
                        )}
                    </Panel>

                    <Panel className="flex flex-col gap-6 p-6 sm:p-10">
                        <div className="flex items-center gap-3">
                            <TabletSmartphone className="size-6 text-flame-strong" />
                            <p className="font-condensed text-sm tracking-[0.3em] text-muted-foreground uppercase">
                                iPhone & iPad
                            </p>
                        </div>
                        <h2 className="font-display text-3xl leading-tight font-black tracking-tight sm:text-4xl">
                            Pakai lewat website
                        </h2>
                        <p className="text-muted-foreground">
                            Aplikasi untuk iPhone belum tersedia. Semua fitur
                            bisa dipakai dari website, dan bisa dipasang di
                            layar utama seperti aplikasi:
                        </p>
                        <Steps
                            steps={[
                                'Buka ggpelim.com di Safari, lalu masuk dengan akun Anda.',
                                'Ketuk tombol Bagikan (kotak dengan panah ke atas).',
                                'Pilih "Tambah ke Layar Utama", lalu ketuk Tambah.',
                                'Buka GGP Elim dari ikon baru di layar utama.',
                            ]}
                        />
                    </Panel>
                </Reveal>
            </section>

            <SiteFooter />
        </>
    );
}

AppDownloadPublic.layout = { nav };
