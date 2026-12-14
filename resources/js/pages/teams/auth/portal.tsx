import { Head, router } from '@inertiajs/react';
import { ArrowRight, Church, HandHeart, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Portal } from '@/modules/teams/types';
import { store } from '@/routes/teams/portal';

const icons: Record<string, typeof Church> = {
    jemaat: Church,
    pelayanan: HandHeart,
    staf: ShieldCheck,
};

type Props = { portals: Portal[]; current: string | null };

/** "Masuk sebagai": shown after sign-in to people with more than one access. */
export default function ChoosePortal({ portals, current }: Props) {
    const choose = (portal: string) => router.post(store.url(), { portal });

    return (
        <>
            <Head title="Masuk sebagai" />
            <div className="flex flex-col gap-3">
                {portals.map((portal) => {
                    const Icon = icons[portal.key] ?? Church;

                    return (
                        <button
                            key={portal.key}
                            type="button"
                            onClick={() => choose(portal.key)}
                            className={cn(
                                'group flex items-center gap-4 border p-4 text-left transition-colors hover:border-flame hover:bg-flame/5 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
                                current === portal.key &&
                                    'border-flame bg-flame/5',
                            )}
                        >
                            <span className="grid size-11 shrink-0 place-items-center bg-muted text-flame-strong">
                                <Icon className="size-5" />
                            </span>
                            <span className="flex-1">
                                <span className="block font-display text-lg font-black tracking-tight">
                                    {portal.title}
                                </span>
                                <span className="block text-sm text-muted-foreground">
                                    {portal.description}
                                </span>
                            </span>
                            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                        </button>
                    );
                })}
            </div>
        </>
    );
}

ChoosePortal.layout = {
    title: 'Masuk sebagai',
    description: 'Anda punya lebih dari satu akses. Pilih yang ingin dibuka.',
};
