import { router } from '@inertiajs/react';

const PING = 30_000;
const ASKED = 'location-asked';
const DEVICE = 'device-id';

/** A random number, so one device is counted once. It says nothing else. */
function deviceId(): string | undefined {
    try {
        let id = localStorage.getItem(DEVICE);

        if (!id || !/^[0-9a-f]{32}$/.test(id)) {
            id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
                n.toString(16).padStart(2, '0'),
            ).join('');
            localStorage.setItem(DEVICE, id);
        }

        return id;
    } catch {
        // No storage: the server tells devices apart by itself.
        return undefined;
    }
}

type Agent = {
    getHighEntropyValues?: (
        hints: string[],
    ) => Promise<{ model?: string; platformVersion?: string }>;
};
type Battery = { charging: boolean; level: number; chargingTime: number };
type Net = { type?: string; effectiveType?: string };

/**
 * Tells the server which page is open and, while it is being looked at,
 * that someone is still there. Visitors who ask not to be tracked are left
 * alone. The browser is asked once per session for the location, to name the
 * town; it is rounded to about a kilometre before it leaves the device.
 */
export function countVisits() {
    const nav = navigator as Navigator & {
        globalPrivacyControl?: boolean;
        userAgentData?: Agent;
        connection?: Net;
        getBattery?: () => Promise<Battery>;
    };

    if (nav.globalPrivacyControl || nav.doNotTrack === '1' || nav.webdriver) {
        return;
    }

    const device = deviceId();
    let model = '';
    let page = '';
    const referrer = document.referrer;

    let position: { latitude: number; longitude: number } | undefined;

    let battery = false;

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
                device_id: device,
                battery,
                ...position,
            }),
        }).catch(() => {
            // Offline: the next one counts.
        });
    };

    const locate = async () => {
        const state = await navigator.permissions
            ?.query({ name: 'geolocation' })
            .then((found) => found.state)
            .catch(() => undefined);

        try {
            if (
                !navigator.geolocation ||
                state === 'denied' ||
                (state !== 'granted' && sessionStorage.getItem(ASKED))
            ) {
                return;
            }

            sessionStorage.setItem(ASKED, '1');
        } catch {
            // No storage: it would ask on every page.
            return;
        }

        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                position = {
                    latitude: Math.round(coords.latitude * 100) / 100,
                    longitude: Math.round(coords.longitude * 100) / 100,
                };
                send('ping');
            },
            () => {
                // Not allowed or not found: the town stays a guess.
            },
            { maximumAge: 3_600_000, timeout: 20_000 },
        );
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

    // A PC says "full and charging", and so does a laptop that is full: only
    // anything else is sure to be a battery.
    const powered = nav.getBattery
        ? nav
              .getBattery()
              .then((of) => {
                  battery = !of.charging || of.level < 1 || of.chargingTime > 0;
              })
              .catch(() => undefined)
        : Promise.resolve();

    void Promise.all([ready, powered]).then(() => {
        opened();
        router.on('navigate', opened);
        // After the page has been seen, and after its first count.
        window.setTimeout(() => void locate(), 3_000);
        window.setInterval(() => {
            if (document.visibilityState === 'visible') {
                send('ping');
            }
        }, PING);
        document.addEventListener('visibilitychange', () => send('ping'));
    });
}
