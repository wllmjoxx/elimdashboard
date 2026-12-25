import { Button } from '@/components/ui/button';
import { useSidebar } from '@/components/ui/sidebar';
import { cn } from '@/lib/utils';

/**
 * Opens and closes the floating menu. Its icon is a small picture of the
 * screen: the pill inside is the menu, and it slides out when that closes.
 */
export function SidebarToggle({ className }: { className?: string }) {
    const { toggleSidebar, isMobile, openMobile, state } = useSidebar();
    const open = isMobile ? openMobile : state === 'expanded';

    return (
        <Button
            variant="ghost"
            size="icon"
            className={cn('size-10', className)}
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={open}
            title={open ? 'Tutup menu (Ctrl+B)' : 'Buka menu (Ctrl+B)'}
            onClick={toggleSidebar}
        >
            <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden
                className="size-[22px]!"
            >
                <rect
                    x="2.75"
                    y="4.25"
                    width="18.5"
                    height="15.5"
                    rx="5.25"
                    stroke="currentColor"
                    strokeWidth="1.6"
                />
                <rect
                    x="5.75"
                    y="7.25"
                    width="5"
                    height="9.5"
                    rx="2.25"
                    fill="currentColor"
                    className={cn(
                        'origin-left transition-[scale,opacity] duration-300 ease-out [transform-box:fill-box] motion-reduce:transition-none',
                        !open && 'scale-x-[0.35] opacity-45',
                    )}
                />
            </svg>
        </Button>
    );
}
