import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Top of an admin page: title and short description on the left, the
 * page's actions (Tambah, Ekspor, ...) on the right like a native toolbar.
 */
export function PageHeader({
    title,
    description,
    actions,
    children,
    className,
}: {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    /** Extra row under the title, e.g. tabs or filters. */
    children?: ReactNode;
    className?: string;
}) {
    return (
        <header
            className={cn(
                'flex flex-col gap-4 border-b border-border pb-5',
                className,
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 space-y-1">
                    <h1 className="text-[1.375rem] leading-tight font-semibold tracking-tight">
                        {title}
                    </h1>
                    {description && (
                        <p className="max-w-3xl text-sm text-muted-foreground">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex flex-wrap items-center gap-2">
                        {actions}
                    </div>
                )}
            </div>
            {children}
        </header>
    );
}

/** Small section title inside a page, with optional actions on the right. */
export function SectionHeader({
    title,
    description,
    actions,
}: {
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-0.5">
                <h2 className="text-[0.9375rem] font-semibold tracking-tight">
                    {title}
                </h2>
                {description && (
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex flex-wrap items-center gap-2">
                    {actions}
                </div>
            )}
        </div>
    );
}
