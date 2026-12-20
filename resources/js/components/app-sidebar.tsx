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
        <Sidebar collapsible="icon" variant="sidebar">
            <SidebarHeader className="h-16 justify-center border-b border-sidebar-border px-3 group-data-[collapsible=icon]:px-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center hover:bg-transparent"
                        >
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-1 py-3">
                <NavMain items={mainNavItems} label="Umum" />
                {groupModuleItems(navigation ?? []).map(([label, items]) => (
                    <NavMain key={label} items={items} label={label} />
                ))}
            </SidebarContent>
        </Sidebar>
    );
}
