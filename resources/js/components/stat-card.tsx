import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const tones = {
    rose: 'bg-(image:--gradient-rose) bg-[#fe7096]',
    blue: 'bg-(image:--gradient-blue) bg-[#047edf]',
    teal: 'bg-(image:--gradient-teal) bg-[#07cdae]',
    violet: 'bg-(image:--gradient-violet) bg-[#9a55ff]',
};

/** Colored summary card: label, big number, optional icon and note. */
export function StatCard({
    label,
    value,
    note,
    icon: Icon,
    tone = 'violet',
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    icon?: LucideIcon;
    tone?: keyof typeof tones;
}) {
    return (
        <div
            className={cn(
                'relative isolate overflow-hidden rounded-[0.625rem] p-5 text-white',
                tones[tone],
            )}
        >
            <span
                aria-hidden
                className="absolute -top-10 -right-10 -z-10 size-36 rounded-full border-[18px] border-white/15"
            />
            <span
                aria-hidden
                className="absolute -right-16 -bottom-20 -z-10 size-44 rounded-full bg-white/10"
            />
            <div className="flex items-start justify-between gap-3">
                <p className="text-[0.9375rem]">{label}</p>
                {Icon && <Icon className="size-5 opacity-90" />}
            </div>
            <p className="mt-3 text-3xl font-bold tabular-nums">{value}</p>
            {note && <p className="mt-3 text-sm opacity-90">{note}</p>}
        </div>
    );
}
