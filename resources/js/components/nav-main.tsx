import { Link, usePage } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

const itemClass =
    'h-11 gap-3.5 rounded-full px-3.5 text-[0.9375rem] font-normal text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground [&>svg]:size-[19px] [&>svg]:text-sidebar-foreground/60 hover:[&>svg]:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-sidebar-accent-foreground';

// The same row as its neighbours; the text lines up with theirs.
const subItemClass =
    'h-11 translate-x-0 rounded-full pr-3.5 pl-[47px] text-[0.9375rem]! font-normal text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground';

/** Menu addresses come both as paths and as full URLs. */
function pathOf(url: string): string {
    return url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
}

export function NavMain({
    items,
    label = 'Menu',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { currentUrl } = useCurrentUrl();
    const { navigation } = usePage().props;
    // The menu item of this page, or else of the section it belongs to: the
    // longest address that the current one continues.
    const current = [
        ...(navigation ?? []).map((item) => item.href),
        ...items.map((item) => toUrl(item.href)),
    ]
        .map(pathOf)
        .filter(
            (path) => currentUrl === path || currentUrl.startsWith(`${path}/`),
        )
        .reduce((best, path) => (path.length > best.length ? path : best), '');
    const isCurrentUrl = (href: NavItem['href']) =>
        pathOf(toUrl(href)) === current;

    return (
        <SidebarGroup className="px-3 py-1">
            <SidebarGroupLabel className="px-3 text-xs font-medium tracking-wide text-sidebar-foreground/50 uppercase">
                {label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-0.5">
                {items.map((item) =>
                    item.items ? (
                        <Collapsible
                            key={item.title}
                            asChild
                            defaultOpen={item.items.some((sub) =>
                                isCurrentUrl(sub.href),
                            )}
                            className="group/collapsible"
                        >
                            <SidebarMenuItem>
                                <CollapsibleTrigger asChild>
                                    <SidebarMenuButton className={itemClass}>
                                        {item.icon && <item.icon />}
                                        <span>{item.title}</span>
                                        <ChevronRight className="ml-auto size-4! transition-transform group-data-[state=open]/collapsible:rotate-90" />
                                    </SidebarMenuButton>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                    <SidebarMenuSub className="mx-0 translate-x-0 gap-0.5 border-l-0 px-0 pt-0.5 pb-0">
                                        {item.items.map((sub) => (
                                            <SidebarMenuSubItem key={sub.title}>
                                                <SidebarMenuSubButton
                                                    asChild
                                                    isActive={isCurrentUrl(
                                                        sub.href,
                                                    )}
                                                    className={subItemClass}
                                                >
                                                    <Link
                                                        href={sub.href}
                                                        prefetch
                                                    >
                                                        <span>{sub.title}</span>
                                                    </Link>
                                                </SidebarMenuSubButton>
                                            </SidebarMenuSubItem>
                                        ))}
                                    </SidebarMenuSub>
                                </CollapsibleContent>
                            </SidebarMenuItem>
                        </Collapsible>
                    ) : (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={isCurrentUrl(item.href)}
                                className={itemClass}
                            >
                                <Link href={item.href} prefetch>
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    ),
                )}
            </SidebarMenu>
        </SidebarGroup>
    );
}
