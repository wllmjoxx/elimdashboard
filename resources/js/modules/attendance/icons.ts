import type { LucideIcon } from 'lucide-react';
import { MapPin, MapPinCheck } from 'lucide-react';

// Sidebar icons of the Absensi module, keyed by the 'icon' value used in
// AttendanceServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    mine: MapPinCheck,
    sites: MapPin,
};
