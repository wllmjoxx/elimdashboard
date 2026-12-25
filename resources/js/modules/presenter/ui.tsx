import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type Page<T> = {
    data: T[];
    links: { url: string | null; label: string; active: boolean }[];
};

export type State = 'trial' | 'active' | 'locked';

export const cell = 'px-5 py-4 align-top';

/** Panel with a table; `columns` with an empty title are for buttons. */
export function Table({
    columns,
    children,
}: {
    columns: string[];
    children: ReactNode;
}) {
    return (
        <div className="overflow-x-auto panel p-0">
            <table className="w-full text-sm [&_tbody>tr]:border-t">
                <thead className="border-b text-left text-xs text-muted-foreground">
                    <tr>
                        {columns.map((title) => (
                            <th
                                key={title}
                                className="px-5 py-3 font-medium whitespace-nowrap"
                            >
                                {title || <span className="sr-only">Aksi</span>}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>{children}</tbody>
            </table>
        </div>
    );
}

export function Pages({ links }: { links: Page<unknown>['links'] }) {
    if (links.length <= 3) {
        return null;
    }

    return (
        <nav aria-label="Halaman" className="flex flex-wrap gap-1">
            {links.map((link) => {
                // Laravel's labels hold HTML entities for the arrows.
                const label = link.label.replace(/&\w+;/g, '').trim();

                return link.url ? (
                    <Link
                        key={link.label}
                        href={link.url}
                        preserveScroll
                        aria-current={link.active ? 'page' : undefined}
                        className={cn(
                            'rounded-md px-3 py-1.5 text-sm',
                            link.active
                                ? 'bg-primary text-primary-foreground'
                                : 'hover:bg-accent',
                        )}
                    >
                        {label}
                    </Link>
                ) : (
                    <span
                        key={link.label}
                        className="px-3 py-1.5 text-sm text-muted-foreground"
                    >
                        {label}
                    </span>
                );
            })}
        </nav>
    );
}

const states = {
    trial: { label: 'Trial', variant: 'secondary' },
    active: { label: 'Aktif', variant: 'default' },
    locked: { label: 'Terkunci', variant: 'destructive' },
} as const;

export function StateBadge({ state }: { state: State }) {
    return <Badge variant={states[state].variant}>{states[state].label}</Badge>;
}

const invoiceVariants = {
    paid: 'default',
    pending: 'secondary',
    expired: 'destructive',
} as const;

export type Invoice = {
    id: number;
    number: string;
    plan: string;
    billing: string;
    amount: number;
    status: keyof typeof invoiceVariants;
    statusLabel: string;
    method: string | null;
    dueAt: string;
    paidAt: string | null;
};

export function InvoiceBadge({ invoice }: { invoice: Invoice }) {
    return (
        <Badge variant={invoiceVariants[invoice.status]}>
            {invoice.statusLabel}
        </Badge>
    );
}
