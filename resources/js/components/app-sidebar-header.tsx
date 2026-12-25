import { useLiquidLens } from '@/components/liquid-lens';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { HeaderClock } from '@/components/header-clock';
import { NavUser } from '@/components/nav-user';
import { NotificationBell } from '@/components/notification-bell';
import { SidebarToggle } from '@/components/sidebar-toggle';
import { ThemeToggle } from '@/components/theme-toggle';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

/**
 * Top bar of the admin app: a glass capsule floating over the page, with the
 * menu button, page path, clock, notifications and the profile menu.
 */
export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const lens = useLiquidLens<HTMLDivElement>({
        radius: 32,
        edge: 16,
        strength: 34,
        blur: 3.5,
    });

    return (
        <header className="sticky top-0 z-20 shrink-0 px-3 pt-3 md:px-6">
            {lens.filter}
            <div
                ref={lens.ref}
                style={lens.style}
                className="relative flex h-16 items-center gap-2 rounded-full glass-nav px-3 sm:gap-3"
            >
                <SidebarToggle />
                <div className="min-w-0 flex-1">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
                <HeaderClock />
                <NotificationBell />
                <ThemeToggle />
                <NavUser />
            </div>
        </header>
    );
}
