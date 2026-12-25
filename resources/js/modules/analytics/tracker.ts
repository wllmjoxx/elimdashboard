import { router } from '@inertiajs/react';

const PING = 30_000;

type Agent = {
    getHighEntropyValues?: (
        hints: string[],
    ) => Promise<{ model?: string; platformVersion?: string }>;
};
type Net = { type?: string; effectiveType?: string };

/**
 * Tells the server which page is open and, while it is being looked at,
 * that someone is still there. Nothing is stored on the device, and
 * visitors who ask not to be tracked are left alone.
 */
export function countVisits() {
    const nav = navigator as Navigator & {
        globalPrivacyControl?: boolean;
        userAgentData?: Agent;
        connection?: Net;
    };

    if (nav.globalPrivacyControl || nav.doNotTrack === '1' || nav.webdriver) {
        return;
    }

    let model = '';
    let page = '';
    const referrer = document.referrer;

    const send = (event: 'view' | 'ping') => {
        const token = /(?:^|; )XSRF-TOKEN=([^;]+)/.exec(document.cookie)?.[1];

        void fetch('/statistik/kunjungan', {
            method: 'POST',
            keepalive: true,
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                // Does not keep an idle staff session open.
                'X-Background': '1',
                'X-XSRF-TOKEN': token ? decodeURIComponent(token) : '',
            },
            body: JSON.stringify({
                event,
                path: window.location.pathname,
                title: document.title.slice(0, 300),
                referrer: referrer.slice(0, 1000),
                screen: `${window.screen.width}x${window.screen.height}`,
                language: navigator.language.slice(0, 20),
                timezone: Intl.DateTimeFormat()
                    .resolvedOptions()
                    .timeZone?.slice(0, 60),
                network: nav.connection?.type ?? nav.connection?.effectiveType,
                model,
            }),
        }).catch(() => {
            // Offline: the next one counts.
        });
    };

    // A moment later, so the page has set its own title.
    const opened = () => {
        if (window.location.pathname === page) {
            return;
        }

        page = window.location.pathname;
        window.setTimeout(() => send('view'), 600);
    };

    // Android browsers can name the phone; others leave it out.
    const ready = nav.userAgentData?.getHighEntropyValues
        ? nav.userAgentData
              .getHighEntropyValues(['model'])
              .then((values) => {
                  model = (values.model ?? '').slice(0, 80);
              })
              .catch(() => undefined)
        : Promise.resolve();

    void ready.then(() => {
        opened();
        router.on('navigate', opened);
        window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                send('ping');
            }
        }, PING);
        document.addEventListener('visibilitychange', () => send('ping'));
    });
}
