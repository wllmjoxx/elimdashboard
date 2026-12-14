import type { LucideIcon } from 'lucide-react';
import { House, IdCard, UsersRound } from 'lucide-react';

// Sidebar icons of the Tim Pelayan module, keyed by the 'icon' value used in
// TeamsServiceProvider::navigation().
export const icons: Record<string, LucideIcon> = {
    index: UsersRound,
    home: House,
    profile: IdCard,
};
