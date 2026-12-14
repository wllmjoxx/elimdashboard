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
                'inline-flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-xl border bg-muted p-0.5',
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
                        'rounded-[10px] px-4 py-1.5 text-sm font-medium whitespace-nowrap transition-colors',
                        value === item.key
                            ? 'bg-card text-foreground shadow-[inset_0_1px_0_var(--panel-edge),0_1px_2px_rgb(0_0_0/0.18)]'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {item.title}
                </button>
            ))}
        </div>
    );
}
