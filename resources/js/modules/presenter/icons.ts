import type { LucideIcon } from 'lucide-react';
import { MonitorPlay } from 'lucide-react';

// Sidebar icons of the Elim Presenter module, keyed by the 'icon' value used in
// PresenterServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    index: MonitorPlay,
};
