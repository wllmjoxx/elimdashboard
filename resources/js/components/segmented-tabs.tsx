import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Native-style segmented control: the one look for page tabs. A tab with an
 * href is a link to its own page.
 */
export function SegmentedTabs<T extends string>({
    tabs,
    value,
    onChange,
    className,
    'aria-label': ariaLabel,
}: {
    tabs: { key: T; title: ReactNode; count?: number; href?: string }[];
    value: T;
    onChange?: (key: T) => void;
    className?: string;
    'aria-label'?: string;
}) {
    const links = tabs.some((item) => item.href);

    return (
        <div
            role={links ? 'navigation' : 'tablist'}
            aria-label={ariaLabel}
            className={cn(
                'inline-flex w-fit max-w-full [scrollbar-width:none] gap-1 overflow-x-auto rounded-lg bg-card p-1 shadow-(--panel-shadow) [&::-webkit-scrollbar]:hidden',
                className,
            )}
        >
            {tabs.map((item) => {
                const active = value === item.key;
                const look = cn(
                    'shrink-0 rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                    active
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                );
                const content = (
                    <>
                        {item.title}
                        {item.count !== undefined && (
                            <span className="ml-1.5 tabular-nums opacity-70">
                                {item.count}
                            </span>
                        )}
                    </>
                );

                return item.href ? (
                    <Link
                        key={item.key}
                        href={item.href}
                        preserveScroll
                        aria-current={active ? 'page' : undefined}
                        className={look}
                    >
                        {content}
                    </Link>
                ) : (
                    <button
                        key={item.key}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => onChange?.(item.key)}
                        className={look}
                    >
                        {content}
                    </button>
                );
            })}
        </div>
    );
}
