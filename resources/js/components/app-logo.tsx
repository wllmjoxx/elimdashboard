import AppLogoIcon from '@/components/app-logo-icon';

/** Sidebar wordmark: gradient badge with the flame, then the church name. */
export default function AppLogo() {
    return (
        <>
            <div className="flex aspect-square size-9 items-center justify-center rounded-lg bg-flame bg-(image:--gradient-primary) shadow-[0_4px_12px_-4px_rgb(154_85_255/0.6)]">
                <AppLogoIcon className="size-5 fill-white" />
            </div>
            <div className="ml-1 grid flex-1 text-left leading-none">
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
