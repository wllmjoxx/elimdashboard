import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';

/**
 * Navbar theme switch: one tap flips between Terang and Gelap. The choice is
 * saved (localStorage + cookie) by useAppearance.
 */
export function AppearanceMenu({ className }: { className?: string }) {
    const { updateAppearance } = useAppearance();

    return (
        <Button
            variant="glass"
            size="icon"
            className={cn('rounded-full', className)}
            aria-label="Ganti tema terang atau gelap"
            onClick={() =>
                // Read the class app.blade.php set before paint, so the
                // current theme is right even when it came from the system.
                updateAppearance(
                    document.documentElement.classList.contains('dark')
                        ? 'light'
                        : 'dark',
                )
            }
        >
            {/* Picked by CSS from the `dark` class that app.blade.php sets
                before paint. Choosing it in JS made the server and browser
                HTML differ, so React threw the page away and rendered it
                again (a visible second load). */}
            <Sun className="dark:hidden" />
            <Moon className="hidden dark:block" />
        </Button>
    );
}
