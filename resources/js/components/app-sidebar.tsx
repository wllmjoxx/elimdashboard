import { Link, usePage } from '@inertiajs/react';
import { LayoutGrid } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { moduleIcon } from '@/lib/module-icons';
import { dashboard } from '@/routes';
import type { ModuleNavItem, NavItem } from '@/types';

const mainNavItems: NavItem[] = [
    {
        title: 'Dashboard',
        href: dashboard(),
        icon: LayoutGrid,
    },
];

// Module items come from the server (ModuleServiceProvider::navigation()),
// grouped by their `group` label in the order the server sent them.
function groupModuleItems(items: ModuleNavItem[]): [string, NavItem[]][] {
    const groups = new Map<string, NavItem[]>();

    for (const item of items) {
        const group = groups.get(item.group) ?? [];
        const entry: NavItem = {
            title: item.title,
            href: item.href,
            icon: moduleIcon(item.module, item.icon),
        };

        if (item.parent) {
            const parent = group.find(
                (g) => g.title === item.parent && g.items,
            );

            if (parent) {
                parent.items!.push(entry);
            } else {
                group.push({
                    title: item.parent,
                    href: item.href,
                    icon: entry.icon,
                    items: [entry],
                });
            }
        } else {
            group.push(entry);
        }

        groups.set(item.group, group);
    }

    return [...groups.entries()];
}

export function AppSidebar() {
    const { navigation } = usePage().props;

    return (
        <Sidebar
            collapsible="offcanvas"
            variant="floating"
            className="p-3 pr-0"
        >
            <SidebarHeader className="h-16 shrink-0 justify-center px-3 pt-3">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="hover:bg-transparent active:bg-transparent"
                        >
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="[scrollbar-width:none] gap-1 py-3 [&::-webkit-scrollbar]:hidden">
                <NavMain items={mainNavItems} label="Umum" />
                {groupModuleItems(navigation ?? []).map(([label, items]) => (
                    <NavMain key={label} items={items} label={label} />
                ))}
            </SidebarContent>
        </Sidebar>
    );
}
