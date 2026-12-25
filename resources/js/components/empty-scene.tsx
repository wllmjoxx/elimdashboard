import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Lines where text will be once there is something to read. */
function Lines({ className }: { className?: string }) {
    return (
        <span className={cn('flex flex-col gap-2', className)}>
            <span className="h-2 w-3/4 rounded-full bg-current opacity-25" />
            <span className="h-2 w-full rounded-full bg-current opacity-15" />
            <span className="h-2 w-1/2 rounded-full bg-current opacity-15" />
        </span>
    );
}

/**
 * Nothing here yet, on the public site: glass cards that wait, drifting
 * softly while a light passes over them. Only `transform` and `opacity`
 * move, so the graphics card does the work and it stays at the screen's own
 * speed (60 frames a second or more), also on a modest phone.
 */
export function EmptyScene({
    icon: Icon,
    title,
    description,
    action,
}: {
    icon: LucideIcon;
    title: string;
    description?: string;
    action?: ReactNode;
}) {
    return (
        <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-10 text-center sm:py-16">
            <div
                aria-hidden="true"
                className="empty-scene relative h-60 w-full max-w-sm text-foreground"
            >
                <span className="empty-glow absolute top-1/2 left-1/2 -mt-32 -ml-32 size-64 rounded-full" />
                <span className="empty-ring absolute top-1/2 left-1/2 -mt-20 -ml-20 size-40 rounded-full border border-flame/50" />
                <span className="empty-ring empty-ring-late absolute top-1/2 left-1/2 -mt-20 -ml-20 size-40 rounded-full border border-flame/50" />

                <span className="empty-card empty-card-left absolute top-9 left-[8%] h-36 w-28 p-4">
                    <span className="mb-4 block size-8 rounded-full bg-current opacity-15" />
                    <Lines />
                </span>
                <span className="empty-card empty-card-right absolute top-9 right-[8%] h-36 w-28 p-4">
                    <span className="mb-4 block size-8 rounded-full bg-current opacity-15" />
                    <Lines />
                </span>
                <span className="empty-card empty-card-front absolute top-5 left-1/2 -ml-[4.75rem] flex h-48 w-[9.5rem] flex-col items-center overflow-hidden p-5">
                    <span className="empty-mark grid size-16 place-items-center rounded-full bg-linear-to-br from-[#fb923c] to-[#ea580c] text-white">
                        <Icon className="size-7" />
                    </span>
                    <Lines className="mt-6 w-full items-center" />
                    <span className="empty-shine absolute inset-y-0 -left-1/2 w-1/2" />
                </span>

                <span className="empty-spark absolute bottom-6 left-[24%] size-1.5 rounded-full bg-flame" />
                <span className="empty-spark empty-spark-2 absolute right-[22%] bottom-4 size-1 rounded-full bg-gold" />
                <span className="empty-spark empty-spark-3 absolute bottom-3 left-[52%] size-1 rounded-full bg-iris" />
            </div>
            <h2 className="mt-4 font-display text-2xl leading-tight font-black tracking-tight text-balance sm:text-3xl">
                {title}
            </h2>
            {description && (
                <p className="mt-3 max-w-md text-base text-pretty text-muted-foreground">
                    {description}
                </p>
            )}
            {action && <div className="mt-6">{action}</div>}
        </div>
    );
}
