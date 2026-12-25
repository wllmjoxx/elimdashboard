import type { LucideIcon } from 'lucide-react';
import { History } from 'lucide-react';

// Sidebar icons of the Riwayat Aktivitas module, keyed by the 'icon' value used in
// ActivityLogServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    index: History,
};
