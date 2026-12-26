import type { ExpoConfig } from 'expo/config';

// Written by `npm run logo` together with the icons.
import ground from './assets/icon-ground.json';

// EXPO_PUBLIC_API_URL points the app at the Laravel site, e.g.
// https://ggpelim.com (production) or http://192.168.1.10:8000 (a laptop on
// the same Wi-Fi). EAS_PROJECT_ID comes from `eas init` and is needed for
// push notifications.
const config: ExpoConfig = {
    name: 'GGP Elim',
    slug: 'ggp-elim',
    scheme: 'ggpelim',
    version: '1.3.4',
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    backgroundColor: '#08080b',
    // App icon: `npm run logo` makes it from the logo in Admin.
    icon: './assets/icon.png',
    ios: {
        bundleIdentifier: 'com.ggpelim.app',
        supportsTablet: true,
        // Lets the admin see the Wi-Fi name when saving a check-in site.
        entitlements: { 'com.apple.developer.networking.wifi-info': true },
    },
    android: {
        package: 'com.ggpelim.app',
        adaptiveIcon: {
            foregroundImage: './assets/adaptive-icon.png',
            monochromeImage: './assets/monochrome-icon.png',
            backgroundColor: ground.color,
        },
        // The router's address for WiFi check-in needs the WiFi state.
        permissions: ['POST_NOTIFICATIONS', 'ACCESS_WIFI_STATE'],
        // Added by libraries, used by nothing in the app.
        blockedPermissions: [
            'android.permission.RECORD_AUDIO',
            'android.permission.SYSTEM_ALERT_WINDOW',
        ],
    },
    plugins: [
        'expo-router',
        'expo-secure-store',
        [
            'expo-notifications',
            { color: '#f97316', icon: './assets/notification-icon.png' },
        ],
        [
            'expo-location',
            {
                locationWhenInUsePermission:
                    'GGP Elim memakai lokasi Anda saat absen, untuk memastikan Anda sudah di gereja, dan untuk mengetahui kota pengunjung aplikasi.',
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
            {
                image: './assets/splash-icon.png',
                imageWidth: 120,
                // The logo is made for this ground, in either theme.
                backgroundColor: ground.color,
                resizeMode: 'contain',
                dark: { backgroundColor: ground.color },
            },
        ],
        // Smaller release build: R8 shrinks and minifies the code, unused
        // resources are dropped. Play Store splits the .aab per device.
        [
            'expo-build-properties',
            {
                android: {
                    // Phones only: ARM 64- and 32-bit. Skipping x86/x86_64
                    // (emulators, Chromebooks) makes the APK ~40% smaller.
                    buildArchs: ['arm64-v8a', 'armeabi-v7a'],
                    enableMinifyInReleaseBuilds: true,
                    enableShrinkResourcesInReleaseBuilds: true,
                    enablePngCrunchInReleaseBuilds: true,
                },
            },
        ],
    ],
    experiments: { typedRoutes: false },
    extra: {
        apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000',
        // Expo project @elimmultimediaministry/ggp-elim (not a secret).
        eas: {
            projectId:
                process.env.EAS_PROJECT_ID ??
                'e708715c-06ac-44d6-9ab5-e5678942c10b',
        },
    },
};

export default config;
