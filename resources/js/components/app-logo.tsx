import { usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

/** Sidebar wordmark: dark badge with the flame, then the church name. */
export default function AppLogo() {
    const custom = Boolean(usePage().props.site?.logoUrl);

    return (
        <>
            <div
                className={cn(
                    'flex aspect-square size-9 shrink-0 items-center justify-center rounded-lg',
                    custom ? 'bg-card' : 'bg-primary',
                )}
            >
                <AppLogoIcon
                    className={
                        custom ? 'size-8' : 'size-5 fill-primary-foreground'
                    }
                />
            </div>
            <div className="ml-1 grid flex-1 text-left leading-none group-data-[collapsible=icon]:hidden">
                <span className="truncate text-[1.0625rem] font-bold tracking-tight">
                    GGP Elim
                </span>
                <span className="mt-1 truncate text-[11px] text-muted-foreground">
                    Rumah Kasih Karunia
                </span>
            </div>
        </>
    );
}
