import { Head, router } from '@inertiajs/react';
import { ArrowRight, Hand, LayoutGrid, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Portal } from '@/modules/teams/types';
import { store } from '@/routes/teams/portal';

// The same marks and colours as "Masuk sebagai" in the app.
const looks: Record<string, { icon: typeof Users; tint: string }> = {
    jemaat: { icon: Users, tint: 'from-[#fb923c] to-[#ea580c]' },
    pelayanan: { icon: Hand, tint: 'from-[#34d399] to-[#059669]' },
    staf: { icon: LayoutGrid, tint: 'from-[#a78bfa] to-[#7c3aed]' },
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
                    const { icon: Icon, tint } =
                        looks[portal.key] ?? looks.jemaat;
                    const active = current === portal.key;

                    return (
                        <button
                            key={portal.key}
                            type="button"
                            aria-current={active || undefined}
                            onClick={() => choose(portal.key)}
                            className={cn(
                                'group flex w-full items-center gap-4 rounded-[1.25rem] border-[1.5px] border-transparent bg-foreground/[0.045] p-4 text-left transition duration-200 hover:bg-foreground/[0.08] focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.985] dark:bg-white/[0.07] dark:hover:bg-white/[0.11]',
                                active && 'border-flame',
                            )}
                        >
                            <span
                                className={cn(
                                    'grid size-12 shrink-0 place-items-center rounded-full bg-linear-to-br text-white',
                                    tint,
                                )}
                            >
                                <Icon className="size-5.5" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-lg leading-tight font-bold tracking-tight">
                                    {portal.title}
                                </span>
                                <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">
                                    {portal.description}
                                </span>
                            </span>
                            <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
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
