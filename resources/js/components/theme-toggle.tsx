import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppearance } from '@/hooks/use-appearance';

/** Top bar button that flips between light and dark. */
export function ThemeToggle() {
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';

    return (
        <Button
            variant="ghost"
            size="icon"
            className="size-9 rounded-full"
            aria-label={dark ? 'Pakai mode terang' : 'Pakai mode gelap'}
            onClick={() => updateAppearance(dark ? 'light' : 'dark')}
        >
            {dark ? (
                <Sun className="size-[18px]" />
            ) : (
                <Moon className="size-[18px]" />
            )}
        </Button>
    );
}
