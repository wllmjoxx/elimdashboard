import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import * as Location from 'expo-location';
import { useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';

import { api } from '@/lib/api';
import { onScreen } from '@/lib/errors';
import { storage } from '@/lib/storage';

const PING = 30_000;

type Position = { latitude: number; longitude: number };

const DEVICE = 'ggp-elim.device';
let device: Promise<string | undefined> | null = null;

/** A random number, so one phone is counted once. It says nothing else. */
function deviceId(): Promise<string | undefined> {
    device ??= (async () => {
        try {
            const saved = await storage.getItemAsync(DEVICE);
            if (saved && /^[0-9a-f]{32}$/.test(saved)) return saved;

            const id = Array.from(await Crypto.getRandomBytesAsync(16), (n) =>
                n.toString(16).padStart(2, '0'),
            ).join('');
            await storage.setItemAsync(DEVICE, id);

            return id;
        } catch {
            return undefined;
        }
    })();

    return device;
}

let position: Position | undefined;
let locating: Promise<Position | undefined> | null = null;

/**
 * About where the phone is, rounded to a kilometre, to name the town. Uses
 * the permission given for check-in and never asks by itself.
 */
function town(): Promise<Position | undefined> {
    locating ??= (async () => {
        if (Platform.OS === 'web') return undefined;

        try {
            const { granted } = await Location.getForegroundPermissionsAsync();
            if (!granted) {
                // Looked at again on the next page: it may be allowed by then.
                locating = null;

                return undefined;
            }

            const found =
                (await Location.getLastKnownPositionAsync()) ??
                (await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Low,
                }));
            position = {
                latitude: Math.round(found.coords.latitude * 100) / 100,
                longitude: Math.round(found.coords.longitude * 100) / 100,
            };

            return position;
        } catch {
            // Location is switched off: the town stays a guess.
            return undefined;
        }
    })();

    return locating;
}

/**
 * Counts the app in Statistik Pengunjung: which screen is open and whether
 * someone is still there. Screens are named without ids ("/kegiatan/[slug]").
 */
export function useVisits() {
    const path = `/${useSegments()
        .filter((part) => !part.startsWith('('))
        .join('/')}`;

    useEffect(() => {
        onScreen(path);
        const send = async (event: 'view' | 'ping') => {
            const device_id = await deviceId();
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
                    device_id,
                    ...position,
                },
            }).catch(() => {
                // Offline or an older server: nothing to tell the user.
            });
        };

        let open = true;
        const known = position !== undefined;
        void send('view');
        if (!known) {
            void town().then((found) => {
                if (found && open) void send('ping');
            });
        }
        const timer = setInterval(() => {
            if (AppState.currentState === 'active') void send('ping');
        }, PING);

        return () => {
            open = false;
            clearInterval(timer);
        };
    }, [path]);
}
