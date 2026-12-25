type Handler = (error: unknown, fatal?: boolean) => void;

let done = false;

/**
 * In a release build React Native closes the app on any error that nobody
 * caught, even one in the press of a button. Called once the first page is
 * up: from then on such an error only stops what caused it. Pages that
 * break while drawing are handled by ErrorBoundary (app/_layout.tsx).
 */
export function keepRunning() {
    const errors = (
        globalThis as {
            ErrorUtils?: {
                getGlobalHandler(): Handler;
                setGlobalHandler(handler: Handler): void;
            };
        }
    ).ErrorUtils;

    if (done || __DEV__ || !errors) return;

    done = true;
    const usual = errors.getGlobalHandler();
    errors.setGlobalHandler((error, fatal) => {
        if (fatal) {
            console.error(error);
        } else {
            usual(error, fatal);
        }
    });
}
