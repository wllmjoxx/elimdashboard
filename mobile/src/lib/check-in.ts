import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

export type Coords = {
    latitude: number;
    longitude: number;
    accuracy: number | null;
    mocked: boolean;
};

/** Own location, or null when not allowed (WiFi gereja can still count). */
export async function locate(): Promise<Coords | null> {
    const permission = await Location.requestForegroundPermissionsAsync();

    if (!permission.granted) return null;

    try {
        const position = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.High,
        });

        return {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            // Android flags positions from "fake GPS" apps; the server
            // refuses them.
            mocked: position.mocked === true,
        };
    } catch {
        // Location is switched off on the phone.
        return null;
    }
}

/**
 * MAC address of the WiFi router the phone is on; null on mobile data or
 * when the phone does not tell (location not allowed or switched off).
 */
export async function routerMac(): Promise<string | null> {
    try {
        NetInfo.configure({ shouldFetchWiFiSSID: true });
        const state = await NetInfo.refresh();
        const mac = state.type === 'wifi' ? state.details.bssid : null;

        return mac && mac !== '02:00:00:00:00:00' ? mac.toLowerCase() : null;
    } catch {
        return null;
    }
}

/** What the server judges a check-in by. Only Android can name the router. */
export async function whereAmI() {
    const coords = await locate();

    return Platform.OS === 'android'
        ? { ...coords, wifi_mac: await routerMac() }
        : { ...coords };
}
