import type { LucideIcon } from 'lucide-react';

/** Page or section title; `icon` adds the same badge as PageHeader. */
export default function Heading({
    title,
    description,
    icon: Icon,
    variant = 'default',
}: {
    title: string;
    description?: string;
    icon?: LucideIcon;
    variant?: 'default' | 'small';
}) {
    if (variant === 'small') {
        return (
            <header>
                <h2 className="mb-0.5 text-base font-medium">{title}</h2>
                {description && (
                    <p className="text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </header>
        );
    }

    return (
        <header className="mb-6 flex items-start gap-3.5">
            {Icon && (
                <div className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
                    <Icon className="size-5" />
                </div>
            )}
            <div className="min-w-0 space-y-1">
                <h2 className="text-[1.375rem] leading-10 font-medium tracking-tight">
                    {title}
                </h2>
                {description && (
                    <p className="max-w-3xl text-sm text-muted-foreground">
                        {description}
                    </p>
                )}
            </div>
        </header>
    );
}
