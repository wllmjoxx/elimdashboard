import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, Menu, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type CSSProperties,
} from 'react';
import type { ReactNode } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { AppearanceMenu } from '@/components/appearance-menu';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Island } from '@/components/island';
import { useLiquidLens } from '@/components/liquid-lens';
import { useIsland } from '@/lib/island';
import { cn } from '@/lib/utils';
import { useVerse } from '@/modules/landing/use-verse';
import { dashboard, home, login, register } from '@/routes';

/**
 * A menu item. Items with an icon are shown as a highlighted icon button
 * next to the theme switch instead of in the text menu (the mobile menu
 * lists them with their label).
 */
export type PublicNavItem = { label: string; href: string; icon?: LucideIcon };

type PublicLayoutProps = {
    children: ReactNode;
    /** Navbar links, set per page via `Page.layout = { nav: [...] }`. */
    nav?: PublicNavItem[];
};

/**
 * Buttons of the public site, colored by the band they sit on: solid and
 * outline are square-cornered; glass is the floating, slightly rounded one.
 */
export const publicButton = {
    solid: 'public-button inline-flex items-center justify-center gap-2 bg-band-solid px-5 py-3 text-[13px] font-semibold tracking-[0.12em] text-band-solid-fg uppercase transition-opacity duration-200 hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none',
    outline:
        'public-button inline-flex items-center justify-center gap-2 border border-band-line px-5 py-3 text-[13px] font-semibold tracking-[0.12em] text-band-fg uppercase transition-colors duration-200 hover:border-band-fg hover:bg-band-fg/10 focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none',
    glass: 'public-button glass-float inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-[13px] font-semibold tracking-[0.12em] text-band-fg uppercase transition-colors duration-200 hover:bg-band-fg/10 focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none',
};

/**
 * A navbar link: Inertia navigation for pages of this site, a normal link
 * for anything else. The current page is marked for screen readers too.
 */
function NavLink({
    item,
    className,
    activeClassName,
    onNavigate,
}: {
    item: PublicNavItem;
    className: string;
    activeClassName: string;
    onNavigate?: () => void;
}) {
    const { url } = usePage();
    const path = url.split(/[?#]/)[0];
    const internal = item.href.startsWith('/');
    const active =
        internal &&
        (path === item.href ||
            (item.href !== home.url() && path.startsWith(`${item.href}/`)));

    if (!internal) {
        return (
            <a href={item.href} className={className} onClick={onNavigate}>
                {item.label}
            </a>
        );
    }

    return (
        <Link
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
                className,
                item.icon && 'flex items-center gap-3',
                active && activeClassName,
            )}
            onClick={onNavigate}
        >
            {item.icon && <item.icon className="size-6 text-flame" />}
            {item.label}
        </Link>
    );
}

// Each link is a capsule; the current page sits in a grey one, like the
// tab bars of iOS 26.
const navLinkClass =
    'rounded-full px-3 py-2 font-nav text-xs font-medium tracking-[0.06em] whitespace-nowrap text-band-muted uppercase transition-colors duration-200 hover:bg-black/[0.05] hover:text-band-fg dark:hover:bg-white/10';
const NAV_GAP = 2;

/**
 * Desktop menu that never runs into the buttons: it measures its items and
 * moves the ones that do not fit into a "Lainnya" menu (font widths differ
 * per computer, so a fixed breakpoint is not enough).
 */
function FittingNav({ nav }: { nav: PublicNavItem[] }) {
    const box = useRef<HTMLDivElement>(null);
    const measure = useRef<HTMLDivElement>(null);
    const [shown, setShown] = useState(nav.length);
    const { url } = usePage();
    const path = url.split(/[?#]/)[0];

    useLayoutEffect(() => {
        const container = box.current;
        const ruler = measure.current;

        if (!container || !ruler) {
            return;
        }

        const fit = () => {
            const widths = [...ruler.children].map(
                (child) => (child as HTMLElement).offsetWidth,
            );
            const more = widths.pop() ?? 0;
            const room = container.clientWidth;
            const total = (n: number) =>
                widths.slice(0, n).reduce((sum, w) => sum + w, 0) +
                Math.max(n - 1, 0) * NAV_GAP;

            if (total(widths.length) <= room) {
                setShown(widths.length);

                return;
            }

            let n = widths.length - 1;

            while (n > 0 && total(n) + NAV_GAP + more > room) {
                n--;
            }

            setShown(n);
        };

        fit();
        const observer = new ResizeObserver(fit);
        observer.observe(container);
        void document.fonts?.ready.then(fit);

        return () => observer.disconnect();
    }, [nav]);

    const rest = nav.slice(shown);
    const restActive = rest.some(
        (item) =>
            path === item.href ||
            (item.href !== home.url() && path.startsWith(`${item.href}/`)),
    );

    return (
        <div
            ref={box}
            className="island-yields relative hidden min-w-0 flex-1 xl:block"
        >
            {/* Invisible copy used only to measure the items. */}
            <div
                ref={measure}
                aria-hidden="true"
                className="pointer-events-none invisible absolute flex"
            >
                {nav.map((item) => (
                    <span key={item.href} className={navLinkClass}>
                        {item.label}
                    </span>
                ))}
                <span className={cn(navLinkClass, 'flex items-center gap-1')}>
                    Lainnya
                    <ChevronDown className="size-3.5" />
                </span>
            </div>

            <nav
                aria-label="Menu utama"
                className="flex items-center justify-center"
                style={{ gap: NAV_GAP }}
            >
                {nav.slice(0, shown).map((item) => (
                    <NavLink
                        key={item.href}
                        item={item}
                        className={navLinkClass}
                        activeClassName="bg-black/[0.08] text-band-fg dark:bg-white/[0.16]"
                    />
                ))}
                {rest.length > 0 && (
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger
                            className={cn(
                                navLinkClass,
                                'flex items-center gap-1 outline-none focus-visible:text-band-fg',
                                restActive &&
                                    'bg-black/[0.08] text-band-fg dark:bg-white/[0.16]',
                            )}
                        >
                            Lainnya
                            <ChevronDown className="size-3.5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            sideOffset={12}
                            className="min-w-44 rounded-xl p-1.5"
                        >
                            {rest.map((item) => (
                                <DropdownMenuItem
                                    key={item.href}
                                    asChild
                                    className="rounded-lg px-3 py-2 font-nav text-xs font-medium tracking-[0.06em] uppercase"
                                >
                                    <Link href={item.href}>{item.label}</Link>
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </nav>
        </div>
    );
}

function Wordmark() {
    const custom = Boolean(usePage().props.site?.logoUrl);

    return (
        <Link
            href={home()}
            className="flex shrink-0 items-center focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none"
            aria-label="GGP Elim, ke Beranda"
        >
            {custom ? (
                // Uploaded logo (Admin › Cabang & Akses), cropped to fit here.
                <AppLogoIcon className="h-10 w-auto max-w-44" />
            ) : (
                <span className="flex size-10 items-center justify-center rounded-full border border-band-line">
                    <AppLogoIcon className="size-6 fill-flame" />
                </span>
            )}
        </Link>
    );
}

/** A highlighted icon button in the header, e.g. the app download. */
function IconNavLink({ item }: { item: PublicNavItem }) {
    const { url } = usePage();
    const Icon = item.icon!;
    const active = url.split(/[?#]/)[0] === item.href;

    return (
        <Link
            href={item.href}
            aria-label={item.label}
            title={item.label}
            aria-current={active ? 'page' : undefined}
            className={cn(
                'group relative flex size-11 items-center justify-center rounded-xl bg-gradient-to-br from-flame to-gold text-white shadow-[0_6px_20px_-6px_var(--flame)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:ring-[3px] focus-visible:ring-flame/50 focus-visible:outline-none',
                active && 'ring-2 ring-band-fg/60',
            )}
        >
            <Icon className="size-5 transition-transform duration-200 group-hover:rotate-[-8deg]" />
            <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 size-2.5 rounded-full border-2 border-band bg-gold motion-safe:animate-pulse"
            />
        </Link>
    );
}

function AuthButtons({ className }: { className?: string }) {
    const { auth } = usePage().props;

    if (auth.user) {
        return (
            <Link
                href={dashboard()}
                className={cn(publicButton.solid, className)}
            >
                Dashboard
            </Link>
        );
    }

    return (
        <>
            <Link
                href={register()}
                className={cn(publicButton.outline, className)}
            >
                Daftar
            </Link>
            <Link href={login()} className={cn(publicButton.solid, className)}>
                Masuk
            </Link>
        </>
    );
}

/**
 * Layout for public pages (Inertia pages under `<module>/public/...`): a
 * floating glass header over each page's top band, in the style of the
 * church's event slides (heavy grotesk, uppercase menu, square buttons).
 * Everything follows the light or dark theme; pages render their own
 * footer and start with a band that leaves room for the header.
 */
export default function PublicLayout({
    children,
    nav = [],
}: PublicLayoutProps) {
    // The layout stays mounted between pages, so close the mobile menu
    // after a link is chosen.
    const [menuOpen, setMenuOpen] = useState(false);
    const island = useIsland();
    const { verse, open, hover, tap } = useVerse();
    const verseBox = useRef<HTMLParagraphElement>(null);
    const [verseRoom, setVerseRoom] = useState(0);
    // A message goes first.
    const showsVerse = open && !island;
    // Until it is back to its own height.
    const [closing, setClosing] = useState(false);
    const [shown, setShown] = useState(showsVerse);

    if (shown !== showsVerse) {
        setShown(showsVerse);
        setClosing(!showsVerse);
    }

    useEffect(() => {
        if (closing) {
            const timer = window.setTimeout(() => setClosing(false), 620);

            return () => window.clearTimeout(timer);
        }
    }, [closing]);

    useLayoutEffect(() => {
        setVerseRoom(showsVerse ? (verseBox.current?.offsetHeight ?? 0) : 0);
    }, [showsVerse, verse]);

    const lens = useLiquidLens<HTMLElement>({
        radius: 40,
        edge: 18,
        strength: 30,
    });

    return (
        <div
            data-public-site
            className="relative isolate min-h-screen bg-band text-foreground"
        >
            {/* One background for the whole page, fixed behind every section,
                so bands never end in a hard line. */}
            <div
                aria-hidden="true"
                className="grain pointer-events-none fixed inset-0 -z-10 transform-gpu overflow-hidden bg-ember"
            />
            <a
                href="#konten"
                className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-background focus:px-4 focus:py-2 focus:text-foreground"
            >
                Lewati ke konten
            </a>

            {/* Fixed holder: the bar stays in one place while scrolling and
                floats over each page's top band (spacing is padding, not
                margin, so nothing leaks above the band). */}
            <div className="pointer-events-none fixed inset-x-0 top-0 z-40 px-3 pt-3 sm:px-6 sm:pt-5">
                {lens.filter}
                <header
                    ref={lens.ref}
                    data-island-room
                    data-island-rises
                    data-island={
                        island && island.left === null ? '' : undefined
                    }
                    data-verse={showsVerse ? '' : undefined}
                    data-stretched={showsVerse || closing ? '' : undefined}
                    {...hover}
                    style={
                        {
                            ...lens.style,
                            '--verse-room': `${verseRoom}px`,
                        } as CSSProperties
                    }
                    className="public-bar pointer-events-auto relative mx-auto rounded-[2rem] glass-nav px-3 pr-3 text-band-fg sm:rounded-[2.25rem] sm:px-6 sm:pr-4 lg:max-w-[calc(80rem+2.5rem)]"
                >
                    <Island />
                    <button
                        type="button"
                        onClick={tap}
                        aria-expanded={showsVerse}
                        aria-label="Ayat Alkitab"
                        className="absolute -bottom-3 left-1/2 z-20 h-6 w-24 -translate-x-1/2 rounded-full focus-visible:ring-2 focus-visible:ring-flame/60 focus-visible:outline-none"
                    />
                    <p
                        ref={verseBox}
                        aria-hidden={!showsVerse}
                        className="public-verse absolute inset-x-6 px-2 pb-4 text-center text-[15px] leading-snug text-balance sm:inset-x-16"
                    >
                        {verse.text}{' '}
                        <span className="font-condensed text-xs tracking-[0.14em] whitespace-nowrap text-band-accent uppercase">
                            {verse.reference}
                        </span>
                    </p>
                    <div className="public-row flex h-16 items-center gap-4 sm:h-[72px]">
                        <Wordmark />

                        <FittingNav nav={nav.filter((item) => !item.icon)} />

                        <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0">
                            {nav
                                .filter((item) => item.icon)
                                .map((item) => (
                                    <IconNavLink key={item.href} item={item} />
                                ))}
                            <AppearanceMenu className="rounded-xl border border-band-line bg-transparent text-band-fg shadow-none hover:bg-band-fg/10 dark:hover:bg-band-fg/10" />
                            <div className="hidden items-center gap-2 md:flex">
                                <AuthButtons className="rounded-xl px-4 py-2.5 font-nav font-medium tracking-[0.08em]" />
                            </div>

                            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                                <SheetTrigger asChild>
                                    <button
                                        type="button"
                                        className="flex size-11 items-center justify-center rounded-full border border-band-line text-band-fg transition-colors hover:bg-band-fg/10 xl:hidden"
                                        aria-label="Buka menu"
                                    >
                                        <Menu className="size-5" />
                                    </button>
                                </SheetTrigger>
                                <SheetContent
                                    side="right"
                                    data-public-menu
                                    className="inset-y-3 right-3 h-auto w-[min(20rem,calc(100%-1.5rem))] gap-2 overflow-y-auto rounded-[28px] border-0 glass-nav bg-[rgb(236_236_240/0.5)] pb-4 text-foreground dark:bg-[rgb(58_58_66/0.5)] [&>button:last-child]:hidden"
                                >
                                    {/* Title and a round close button on one line. */}
                                    <SheetHeader className="flex-row items-center justify-between px-5 pt-4 pb-1">
                                        <SheetTitle className="font-condensed text-sm tracking-[0.24em] text-muted-foreground">
                                            MENU
                                        </SheetTitle>
                                        <SheetClose
                                            className="flex size-10 items-center justify-center rounded-full bg-black/[0.06] text-foreground transition-colors hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-flame/50 focus-visible:outline-none dark:bg-white/10 dark:hover:bg-white/15"
                                            aria-label="Tutup menu"
                                        >
                                            <X className="size-5" />
                                        </SheetClose>
                                        <SheetDescription className="sr-only">
                                            Navigasi situs
                                        </SheetDescription>
                                    </SheetHeader>
                                    <nav
                                        aria-label="Menu utama"
                                        className="flex flex-col gap-1 px-3"
                                    >
                                        {nav.map((item) => (
                                            <NavLink
                                                key={item.href}
                                                item={item}
                                                className="rounded-full px-4 py-2.5 font-display text-lg font-extrabold tracking-tight transition-colors hover:bg-black/[0.05] dark:hover:bg-white/10"
                                                activeClassName="bg-black/[0.08] text-flame dark:bg-white/[0.16]"
                                                onNavigate={() =>
                                                    setMenuOpen(false)
                                                }
                                            />
                                        ))}
                                    </nav>
                                    <div className="mt-4 grid gap-3 px-4 md:hidden">
                                        <AuthButtons className="w-full rounded-full" />
                                    </div>
                                </SheetContent>
                            </Sheet>
                        </div>
                    </div>
                </header>
            </div>

            <main id="konten">{children}</main>
        </div>
    );
}
