import * as Application from 'expo-application';
import * as Device from 'expo-device';

import { api } from './api';

let screen = '/';

/** Screens are named without ids ("/tim/[id]"). */
export function onScreen(path: string) {
    screen = path;
}

const sent = new Set<string>();

/**
 * Tells the server that a page broke: which one, on what phone, and the
 * error itself. Nothing about the person beyond who is signed in. Returns
 * a short code to mention when asking for help.
 */
export function reportError(error: Error): string {
    const code = Date.now().toString(36).slice(-5).toUpperCase();
    const key = `${screen}|${error.message}`;

    if (!sent.has(key)) {
        sent.add(key);
        void api('/galat', {
            method: 'POST',
            background: true,
            body: {
                code,
                screen: screen.slice(0, 120),
                message: `${error.name}: ${error.message}`.slice(0, 300),
                stack: (error.stack ?? '').slice(0, 1500),
                version: Application.nativeApplicationVersion ?? '-',
                model: [Device.brand, Device.modelName]
                    .filter(Boolean)
                    .join(' ')
                    .slice(0, 80),
                os: `${Device.osName ?? ''} ${Device.osVersion ?? ''}`
                    .trim()
                    .slice(0, 40),
            },
        }).catch(() => {
            // Offline or an older server.
        });
    }

    return code;
}
