import NetInfo from '@react-native-community/netinfo';
import * as Location from 'expo-location';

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

/** Name of the WiFi the phone is on; null on mobile data or when hidden. */
export async function wifiName(): Promise<string | null> {
    try {
        NetInfo.configure({ shouldFetchWiFiSSID: true });
        const state = await NetInfo.refresh();
        const ssid = state.type === 'wifi' ? state.details?.ssid : null;

        return ssid && !ssid.includes('unknown') ? ssid : null;
    } catch {
        return null;
    }
}
