import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { storage } from './storage';

const KEY = 'ggp-elim.permissions-asked';

let asking: Promise<void> | null = null;

/**
 * Asks for everything the app needs at its first start, with the phone's
 * own dialogs, one after the other: notifications, then location (for
 * check-in at church and its WiFi). Photos need none: the phone's own photo
 * picker is used. Someone who says no is asked again only where the app
 * really needs it.
 */
export function askPermissions(): Promise<void> {
    asking ??= ask();

    return asking;
}

async function ask() {
    if (Platform.OS === 'web') return;

    try {
        if (await storage.getItemAsync(KEY)) return;

        // Android 13 shows its dialog only once the app has a channel.
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'Umum',
                importance: Notifications.AndroidImportance.DEFAULT,
            });
        }

        await Notifications.requestPermissionsAsync();
        await Location.requestForegroundPermissionsAsync();
        await storage.setItemAsync(KEY, '1');
    } catch {
        // Asked again where it is needed.
    }
}
