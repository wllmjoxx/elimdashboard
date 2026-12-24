import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Small key-value store: the phone's secure storage, or localStorage in the
 * web preview (secure storage does not exist in a browser).
 */
const web = Platform.OS === 'web';

export const storage = {
    getItemAsync: async (key: string): Promise<string | null> =>
        web
            ? (globalThis.localStorage?.getItem(key) ?? null)
            : SecureStore.getItemAsync(key),
    setItemAsync: async (key: string, value: string): Promise<void> =>
        web
            ? globalThis.localStorage?.setItem(key, value)
            : SecureStore.setItemAsync(key, value),
    deleteItemAsync: async (key: string): Promise<void> =>
        web
            ? globalThis.localStorage?.removeItem(key)
            : SecureStore.deleteItemAsync(key),
};
