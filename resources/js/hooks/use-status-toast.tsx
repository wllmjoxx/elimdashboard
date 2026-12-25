import { usePage } from '@inertiajs/react';
import { Bell } from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

/**
 * Shows the server's status of this visit ("Kode masuk sudah dikirim…") as
 * a glass notice in the top right corner, once per visit.
 */
export function useStatusToast(): void {
    const page = usePage<{ status?: unknown }>();

    useEffect(() => {
        const { status } = page.props;

        // "verification-link-sent" and the like are codes, not text.
        if (typeof status !== 'string' || !status.includes(' ')) {
            return;
        }

        // A moment later: the notices have to be on the page first, and the
        // eye is still on the page that just changed.
        const timer = window.setTimeout(
            () =>
                toast(status, {
                    icon: <Bell className="size-4.5" />,
                    duration: 8000,
                }),
            250,
        );

        return () => window.clearTimeout(timer);
    }, [page]);
}
