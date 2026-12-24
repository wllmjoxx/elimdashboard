import { ArrowLeft } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { goBack } from '@/lib/back';
import { cn } from '@/lib/utils';

/**
 * Top of an admin page: title and short description on the left, the
 * page's actions (Tambah, Ekspor, ...) on the right like a native toolbar.
 */
export function PageHeader({
    icon: Icon,
    title,
    description,
    actions,
    children,
    back,
    className,
}: {
    /** Shown in a badge before the title. */
    icon?: LucideIcon;
    title: ReactNode;
    description?: ReactNode;
    actions?: ReactNode;
    /** Extra row under the title, e.g. tabs or filters. */
    children?: ReactNode;
    /** "Kembali" link above the title: the previous page, else `href`. */
    back?: { href: string; label?: string };
    className?: string;
}) {
    return (
        <header className={cn('flex flex-col gap-4', className)}>
            {back && (
                <a
                    href={back.href}
                    onClick={(event) => {
                        event.preventDefault();
                        goBack(back.href);
                    }}
                    className="-mb-1 inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {back.label ?? 'Kembali'}
                </a>
            )}
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="flex min-w-0 items-start gap-3.5">
                    {Icon && (
                        <div className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
                            <Icon className="size-5" />
                        </div>
                    )}
                    <div className="min-w-0 space-y-1">
                        <h1 className="text-[1.375rem] leading-10 font-medium tracking-tight">
                            {title}
                        </h1>
                        {description && (
                            <p className="max-w-3xl text-sm text-muted-foreground">
                                {description}
                            </p>
                        )}
                    </div>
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
                <h2 className="text-base font-medium">{title}</h2>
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
