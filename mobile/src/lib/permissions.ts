import * as Application from 'expo-application';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

/**
 * What the phone has to allow. Photos need nothing: the phone's own photo
 * picker is used.
 */
export type Need = 'notifications' | 'location';

async function ask(need: Need, request: boolean) {
    if (need === 'location') {
        return request
            ? Location.requestForegroundPermissionsAsync()
            : Location.getForegroundPermissionsAsync();
    }

    // Android 13 shows its dialog only once the app has a channel.
    if (request && Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'Umum',
            importance: Notifications.AndroidImportance.DEFAULT,
        });
    }

    return request
        ? Notifications.requestPermissionsAsync()
        : Notifications.getPermissionsAsync();
}

export async function isAllowed(need: Need): Promise<boolean> {
    try {
        return (await ask(need, false)).granted;
    } catch {
        return false;
    }
}

/** The phone's own page with the switch for this. */
async function openSettings(need: Need) {
    if (Platform.OS === 'android' && need === 'notifications') {
        try {
            await Linking.sendIntent(
                'android.settings.APP_NOTIFICATION_SETTINGS',
                [
                    {
                        key: 'android.provider.extra.APP_PACKAGE',
                        value: Application.applicationId ?? '',
                    },
                ],
            );

            return;
        } catch {
            // Some phones lack that page: the app's own page has it too.
        }
    }

    await Linking.openSettings();
}

/**
 * Asks with the phone's dialog. Someone who refused before is not shown
 * that dialog again by the phone, so they go to its settings instead.
 */
export async function allow(need: Need): Promise<boolean> {
    try {
        const before = await ask(need, false);
        if (before.granted) return true;

        if (before.canAskAgain) {
            const asked = Date.now();
            const answer = await ask(need, true);

            // An answer this fast is the phone's, no dialog was shown.
            if (answer.granted || Date.now() - asked > 400) {
                return answer.granted;
            }
        }

        await openSettings(need);
    } catch {
        // Nothing to open: the page keeps its button.
    }

    return false;
}

/** Which of these are missing; looks again when the app comes back. */
export function useMissing(needs: Need[]): {
    missing: Need[] | null;
    check: () => Promise<void>;
} {
    const [missing, setMissing] = useState<Need[] | null>(null);
    const key = needs.join();

    const check = useCallback(async () => {
        const all = key ? (key.split(',') as Need[]) : [];
        const allowed = await Promise.all(all.map(isAllowed));
        setMissing(all.filter((_, index) => !allowed[index]));
    }, [key]);

    useEffect(() => {
        void check();
        const listener = AppState.addEventListener('change', (state) => {
            if (state === 'active') void check();
        });

        return () => listener.remove();
    }, [check]);

    return { missing, check };
}
