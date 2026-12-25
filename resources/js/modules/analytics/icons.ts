import type { LucideIcon } from 'lucide-react';
import { ChartColumn } from 'lucide-react';

// Sidebar icons of the Statistik Pengunjung module, keyed by the 'icon' value used in
// AnalyticsServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    index: ChartColumn,
};
