import { Link, usePage } from '@inertiajs/react';
import {
    DatabaseBackup,
    Palette,
    ScanSearch,
    Settings,
    ShieldCheck,
    UserRound,
} from 'lucide-react';
import type { PropsWithChildren } from 'react';
import { PageHeader } from '@/components/page-header';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn, toUrl } from '@/lib/utils';
import { edit as editAppearance } from '@/routes/appearance';
import { index as backup } from '@/routes/backup';
import { index as guard } from '@/routes/guard';
import { edit } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';
import type { NavItem } from '@/types';

const sidebarNavItems: NavItem[] = [
    { title: 'Profil', href: edit(), icon: UserRound },
    { title: 'Keamanan', href: editSecurity(), icon: ShieldCheck },
    { title: 'Tampilan', href: editAppearance(), icon: Palette },
];

/** For the whole site; the server says who may open them. */
const systemNavItems: (NavItem & { route: string })[] = [
    {
        route: 'backup.index',
        title: 'Cadangan database',
        href: backup(),
        icon: DatabaseBackup,
    },
    {
        route: 'guard.index',
        title: 'Cek keamanan',
        href: guard(),
        icon: ScanSearch,
    },
];

/**
 * Account settings: a frosted frame on a soft backdrop, with the sections on
 * the left and each page's cards on the right.
 */
export default function SettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const { systemSettings = [] } = usePage<{ systemSettings?: string[] }>()
        .props;
    const system = systemNavItems.filter(({ route }) =>
        systemSettings.includes(route),
    );
    const groups = [
        { label: 'Akun', items: sidebarNavItems },
        ...(system.length > 0 ? [{ label: 'Situs', items: system }] : []),
    ];

    return (
        <div className="flex flex-1 flex-col gap-6 soft-backdrop p-6">
            <PageHeader icon={Settings} title="Pengaturan" />

            <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)]">
                <aside className="flex h-fit flex-col gap-3 rounded-xl frost p-3">
                    {groups.map(({ label, items }) => (
                        <nav
                            key={label}
                            className="flex flex-col gap-1"
                            aria-label={label}
                        >
                            <p className="px-3 pt-1 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                {label}
                            </p>
                            {items.map((item) => {
                                const active = isCurrentOrParentUrl(item.href);

                                return (
                                    <Link
                                        key={toUrl(item.href)}
                                        href={item.href}
                                        className={cn(
                                            'flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors',
                                            active
                                                ? 'bg-card font-medium text-foreground shadow-(--panel-shadow)'
                                                : 'text-muted-foreground hover:bg-card/60 hover:text-foreground',
                                        )}
                                    >
                                        {item.icon && (
                                            <item.icon className="size-4" />
                                        )}
                                        {item.title}
                                    </Link>
                                );
                            })}
                        </nav>
                    ))}
                </aside>

                <div className="flex min-w-0 flex-col gap-4 [&>*:not(.sr-only)]:rounded-xl [&>*:not(.sr-only)]:frost [&>*:not(.sr-only)]:p-6">
                    {children}
                </div>
            </div>
        </div>
    );
}
