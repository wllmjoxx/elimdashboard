import type { Auth } from '@/types/auth';
import type { ModuleNavItem } from '@/types/navigation';

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@inertiajs/core' {
    export interface InertiaConfig {
        sharedPageProps: {
            name: string;
            auth: Auth;
            navigation: ModuleNavItem[];
            /** Logo and tab icon of the branch; null = built-in mark. */
            site?: {
                logoUrl: string | null;
                faviconUrl: string | null;
                logoAdaptive: boolean;
            };
            sidebarOpen: boolean;
            [key: string]: unknown;
        };
    }
}
