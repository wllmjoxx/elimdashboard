import type { ExpoConfig } from 'expo/config';

// EXPO_PUBLIC_API_URL points the app at the Laravel site, e.g.
// https://ggpelim.com (production) or http://192.168.1.10:8000 (a laptop on
// the same Wi-Fi). EAS_PROJECT_ID comes from `eas init` and is needed for
// push notifications.
const config: ExpoConfig = {
    name: 'GGP Elim',
    slug: 'ggp-elim',
    scheme: 'ggpelim',
    version: '1.0.0',
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    backgroundColor: '#08080b',
    ios: {
        bundleIdentifier: 'com.ggpelim.app',
        supportsTablet: true,
    },
    android: {
        package: 'com.ggpelim.app',
        adaptiveIcon: { backgroundColor: '#08080b' },
        permissions: ['POST_NOTIFICATIONS'],
    },
    plugins: [
        'expo-router',
        'expo-secure-store',
        ['expo-notifications', { color: '#f97316' }],
        [
            'expo-location',
            {
                locationWhenInUsePermission:
                    'GGP Elim memakai lokasi Anda hanya saat absen, untuk memastikan Anda sudah di gereja.',
            },
        ],
        [
            'expo-image-picker',
            {
                photosPermission:
                    'GGP Elim memakai foto Anda untuk foto profil jemaat.',
            },
        ],
        [
            'expo-splash-screen',
            { backgroundColor: '#08080b', resizeMode: 'contain' },
        ],
    ],
    experiments: { typedRoutes: false },
    extra: {
        apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000',
        eas: { projectId: process.env.EAS_PROJECT_ID },
    },
};

export default config;
