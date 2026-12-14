import type { LucideIcon } from 'lucide-react';
import { ArrowLeftRight, CalendarClock } from 'lucide-react';

// Sidebar icons of the Jadwal Pelayanan module, keyed by the 'icon' value used in
// SchedulesServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    mine: CalendarClock,
    history: ArrowLeftRight,
};
