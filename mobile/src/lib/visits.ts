import * as Application from 'expo-application';
import * as Device from 'expo-device';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Dimensions } from 'react-native';

import { api } from '@/lib/api';

const PING = 30_000;

/**
 * Counts the app in Statistik Pengunjung: which screen is open and whether
 * someone is still there. Screens are named without ids ("/kegiatan/[slug]").
 */
export function useVisits() {
    const path = `/${useSegments()
        .filter((part) => !part.startsWith('('))
        .join('/')}`;

    useEffect(() => {
        const send = (event: 'view' | 'ping') => {
            const { width, height } = Dimensions.get('screen');
            const locale = Intl.DateTimeFormat().resolvedOptions();

            void api('/kunjungan', {
                method: 'POST',
                background: event === 'ping',
                body: {
                    event,
                    path,
                    model: [Device.brand, Device.modelName]
                        .filter(Boolean)
                        .join(' ')
                        .slice(0, 80),
                    os: `${Device.osName ?? ''} ${Device.osVersion ?? ''}`
                        .trim()
                        .slice(0, 40),
                    version: Application.nativeApplicationVersion ?? undefined,
                    screen: `${Math.round(width)}x${Math.round(height)}`,
                    language: locale.locale,
                    timezone: locale.timeZone,
                },
            }).catch(() => {
                // Offline or an older server: nothing to tell the user.
            });
        };

        send('view');
        const timer = setInterval(() => {
            if (AppState.currentState === 'active') send('ping');
        }, PING);

        return () => clearInterval(timer);
    }, [path]);
}
