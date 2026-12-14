import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { MonthNav } from '@/modules/kpi/types';

export function MonthSwitcher({ base, nav }: { base: string; nav: MonthNav }) {
    return (
        <div className="flex items-center gap-1 rounded-md bg-card p-1 shadow-(--panel-shadow)">
            <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label="Bulan sebelumnya"
                onClick={() => router.get(`${base}?bulan=${nav.previous}`)}
            >
                <ChevronLeft />
            </Button>
            <span className="min-w-32 text-center text-sm font-medium">
                {nav.label}
            </span>
            <Button
                size="icon"
                variant="ghost"
                className="size-8"
                aria-label="Bulan berikutnya"
                onClick={() => router.get(`${base}?bulan=${nav.next}`)}
            >
                <ChevronRight />
            </Button>
        </div>
    );
}
