import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type Step = {
    label: string;
    state: 'done' | 'current' | 'failed' | 'todo';
    note?: string;
};

/** Horizontal progress: each step is a dot on a line with a label below. */
export function ProgressSteps({ steps }: { steps: Step[] }) {
    return (
        <ol
            className="grid"
            style={{
                gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
            }}
        >
            {steps.map((step, index) => (
                <li
                    key={step.label}
                    className="relative flex flex-col items-center gap-1.5 text-center"
                >
                    {index > 0 && (
                        <span
                            aria-hidden
                            className={cn(
                                'absolute top-3 right-1/2 h-0.5 w-full -translate-y-1/2',
                                step.state === 'todo'
                                    ? 'bg-border'
                                    : step.state === 'failed'
                                      ? 'bg-foreground/30'
                                      : 'bg-primary',
                            )}
                        />
                    )}
                    <span
                        className={cn(
                            'relative z-10 grid size-6 place-items-center rounded-full border-2',
                            step.state === 'done' &&
                                'border-primary bg-primary text-primary-foreground',
                            step.state === 'current' &&
                                'border-primary bg-card',
                            step.state === 'failed' &&
                                'border-destructive bg-destructive',
                            step.state === 'todo' && 'border-border bg-card',
                        )}
                    >
                        {step.state === 'done' && (
                            <Check className="size-3.5" strokeWidth={3} />
                        )}
                        {step.state === 'failed' && (
                            <X className="size-3.5" strokeWidth={3} />
                        )}
                        {step.state === 'current' && (
                            <span className="size-2 animate-pulse rounded-full bg-primary" />
                        )}
                    </span>
                    <span
                        className={cn(
                            'px-1 text-xs font-medium',
                            step.state === 'todo'
                                ? 'text-muted-foreground'
                                : step.state === 'failed'
                                  ? 'text-foreground line-through decoration-foreground/40'
                                  : 'text-foreground',
                        )}
                    >
                        {step.label}
                    </span>
                    {step.note && (
                        <span className="px-1 text-[11px] leading-tight text-muted-foreground">
                            {step.note}
                        </span>
                    )}
                </li>
            ))}
        </ol>
    );
}
