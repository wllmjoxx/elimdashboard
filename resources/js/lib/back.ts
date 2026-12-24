import { router } from '@inertiajs/react';

/**
 * Counts page visits inside the app, so "Kembali" can go back in history
 * only when the previous page is ours; otherwise it opens a fallback.
 */
let visits = 0;

router.on('navigate', () => {
    visits += 1;
});

export function goBack(fallback: string): void {
    if (visits > 1 && window.history.length > 1) {
        window.history.back();

        return;
    }

    router.visit(fallback);
}
