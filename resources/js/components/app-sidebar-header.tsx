import { Breadcrumbs } from '@/components/breadcrumbs';
import { HeaderClock } from '@/components/header-clock';
import { NavUser } from '@/components/nav-user';
import { NotificationBell } from '@/components/notification-bell';
import { ThemeToggle } from '@/components/theme-toggle';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

/** Top bar of the admin app: page path, clock, notifications and the profile menu. */
export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-border/60 bg-card/45 px-4 backdrop-blur-2xl backdrop-saturate-150 md:px-6">
            <SidebarTrigger className="-ml-1 size-8" />
            <span aria-hidden className="h-5 w-px bg-border" />
            <div className="min-w-0 flex-1">
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <HeaderClock />
            <NotificationBell />
            <ThemeToggle />
            <span aria-hidden className="hidden h-8 w-px bg-border sm:block" />
            <NavUser />
        </header>
    );
}
