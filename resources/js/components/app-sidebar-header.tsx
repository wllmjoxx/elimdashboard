import { Breadcrumbs } from '@/components/breadcrumbs';
import { HeaderClock } from '@/components/header-clock';
import { NavUser } from '@/components/nav-user';
import { ThemeToggle } from '@/components/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

/** Top bar of the admin app: page path, clock and the profile menu. */
export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const title = breadcrumbs.at(-1)?.title;

    return (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
            <SidebarTrigger className="-ml-1 size-8" />
            <span aria-hidden className="h-5 w-px bg-border" />
            <div className="min-w-0 flex-1">
                {breadcrumbs.length > 1 ? (
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                ) : (
                    <p className="truncate text-[0.9375rem] font-semibold">
                        {title ?? 'GGP Elim'}
                    </p>
                )}
            </div>
            <HeaderClock />
            <ThemeToggle />
            <span aria-hidden className="hidden h-8 w-px bg-border sm:block" />
            <NavUser />
        </header>
    );
}
