import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Native-style segmented control used as page tabs. */
export function SegmentedTabs<T extends string>({
    tabs,
    value,
    onChange,
    className,
}: {
    tabs: { key: T; title: ReactNode }[];
    value: T;
    onChange: (key: T) => void;
    className?: string;
}) {
    return (
        <div
            role="tablist"
            className={cn(
                'inline-flex w-fit max-w-full gap-1 overflow-x-auto rounded-lg bg-card p-1 shadow-(--panel-shadow)',
                className,
            )}
        >
            {tabs.map((item) => (
                <button
                    key={item.key}
                    role="tab"
                    type="button"
                    aria-selected={value === item.key}
                    onClick={() => onChange(item.key)}
                    className={cn(
                        'rounded-md px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                        value === item.key
                            ? 'bg-primary bg-(image:--gradient-primary) text-white'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {item.title}
                </button>
            ))}
        </div>
    );
}
