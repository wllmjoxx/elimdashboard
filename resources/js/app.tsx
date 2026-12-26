import { createInertiaApp, router } from '@inertiajs/react';
import { AskDialog } from '@/components/ask-dialog';
import { UploadTray } from '@/components/upload-tray';
import { TooltipProvider } from '@/components/ui/tooltip';
import { initializeTheme } from '@/hooks/use-appearance';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import PublicLayout from '@/layouts/public-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { showInIsland } from '@/lib/island';
import { countVisits } from '@/modules/analytics/tracker';
import type { FlashToast } from '@/types/ui';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            // Public pages live in resources/js/pages/<module>/public/.
            case name.includes('/public/'):
                return PublicLayout;
            // Sign-in pages of the app and of modules (<module>/auth/...).
            case name.startsWith('auth/') || name.includes('/auth/'):
                return AuthLayout;
            // Pengaturan, also the parts that modules add (<module>/settings/...).
            case name.startsWith('settings/') || name.includes('/settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <AskDialog />
                <UploadTray />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// Inertia::flash('toast', ...) shows in the island, like every feedback.
router.on('flash', (event) => {
    const data = event.detail.flash.toast as FlashToast | undefined;

    if (data) {
        showInIsland(data.message, data.type);
    }
});

// An error while moving between pages (404, 403, 500, an expired session
// ...) shows the site's own error page instead of Inertia's white modal.
router.on('httpException', (event) => {
    const { response } = event.detail;

    if (typeof response.data !== 'string') {
        return;
    }

    event.preventDefault();

    if (response.status === 419) {
        window.location.reload();

        return;
    }

    // The scripts of that page run under the rules of this one.
    const nonce =
        document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce;
    const html = nonce
        ? response.data.replace(/(<script nonce=")[^"]*/g, `$1${nonce}`)
        : response.data;

    document.open();
    document.write(html);
    document.close();
});

// Counts this visit for Statistik Pengunjung.
countVisits();

// This will set light / dark mode on load...
initializeTheme();
