import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Shown instead of a list that has no rows yet, with the button to add one. */
export function EmptyState({
    icon: Icon,
    title,
    description,
    action,
    className,
}: {
    icon: LucideIcon;
    title: string;
    description?: ReactNode;
    action?: ReactNode;
    className?: string;
}) {
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center gap-3 rounded-[0.875rem] border border-dashed border-border px-6 py-12 text-center',
                className,
            )}
        >
            <div className="grid size-12 place-items-center rounded-xl border border-border bg-card text-muted-foreground shadow-[inset_0_1px_0_var(--panel-edge)]">
                <Icon className="size-5" />
            </div>
            <div className="space-y-1">
                <p className="font-semibold">{title}</p>
                {description && (
                    <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {action && <div className="mt-1">{action}</div>}
        </div>
    );
}
