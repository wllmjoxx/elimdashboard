import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Summary card: label, big number, optional icon and note. */
export function StatCard({
    label,
    value,
    note,
    icon: Icon,
}: {
    label: string;
    value: ReactNode;
    note?: ReactNode;
    icon?: LucideIcon;
}) {
    return (
        <div className="panel p-5">
            <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-muted-foreground">{label}</p>
                {Icon && <Icon className="size-5 text-muted-foreground" />}
            </div>
            <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
            {note && (
                <p className="mt-2 text-sm text-muted-foreground">{note}</p>
            )}
        </div>
    );
}
