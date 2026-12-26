import { useLiquidLens } from '@/components/liquid-lens';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { HeaderClock } from '@/components/header-clock';
import { Island } from '@/components/island';
import { NavUser } from '@/components/nav-user';
import { NotificationBell } from '@/components/notification-bell';
import { SidebarToggle } from '@/components/sidebar-toggle';
import { ThemeToggle } from '@/components/theme-toggle';
import { useIsland } from '@/lib/island';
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
    const island = useIsland();
    const lens = useLiquidLens<HTMLDivElement>({
        radius: 32,
        edge: 16,
        strength: 34,
        blur: 3.5,
    });

    return (
        <header className="sticky top-0 z-20 h-19 shrink-0 px-3 pt-3 md:px-6">
            {lens.filter}
            <div
                ref={lens.ref}
                data-island-room
                data-island={island && island.left === null ? '' : undefined}
                style={lens.style}
                className="island-room relative rounded-[2rem] glass-nav px-3"
            >
                <Island />
                <div className="flex h-16 items-center gap-2 sm:gap-3">
                    <SidebarToggle />
                    <div className="island-yields-sm min-w-0 flex-1">
                        <Breadcrumbs breadcrumbs={breadcrumbs} />
                    </div>
                    <div className="island-yields max-lg:hidden">
                        <HeaderClock />
                    </div>
                    <div className="island-yields-sm flex items-center gap-2 sm:gap-3">
                        <NotificationBell />
                        <ThemeToggle />
                        <NavUser />
                    </div>
                </div>
            </div>
        </header>
    );
}
