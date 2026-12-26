import {
    focusManager,
    QueryClient,
    QueryClientProvider,
} from '@tanstack/react-query';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import {
    type ErrorBoundaryProps,
    type Href,
    router,
    Stack,
    ThemeProvider,
} from 'expo-router';
import { DarkTheme, DefaultTheme } from 'expo-router/react-navigation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';

import { Alert } from '@/lib/alert';
import { headerOptions } from '@/components/navigation';
import { GlassLevelProvider } from '@/components/glass';
import { Island, IslandNews } from '@/components/island';
import { Dialogs } from '@/components/dialogs';
import { PermissionSheet } from '@/components/permission-sheet';
import { PortalHost } from '@/components/portal';
import { SessionGuard } from '@/components/session-guard';
import { StartCover } from '@/components/start-cover';
import { UploadTray } from '@/components/upload-tray';
import { Band, Body, Button, FlameMark, Heading, Label } from '@/components/ui';
import { ApiError, isOlder } from '@/lib/api';
import { useAppConfig } from '@/lib/config';
import { PortalProvider, usePortal } from '@/lib/portal';
import { SessionProvider, useSession } from '@/lib/session';
import { reportError } from '@/lib/errors';
import { keepRunning } from '@/lib/keep-running';
import { useVisits } from '@/lib/visits';
import { space, usePalette } from '@/theme';

// Cached content shows instantly and refreshes in the background; only one
// retry so a server under load is not hammered by hundreds of phones.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 60_000,
            gcTime: 30 * 60_000,
            // Asking again does not change a refusal.
            retry: (count, error) =>
                count < 1 &&
                !(
                    error instanceof ApiError &&
                    error.status >= 400 &&
                    error.status < 500
                ),
        },
    },
});

// Refetch stale data when the app comes back to the foreground.
AppState.addEventListener('change', (state) => {
    focusManager.setFocused(state === 'active');
});

/**
 * Opens the screen a push message points to.
 */
function useNotificationLinks() {
    useEffect(() => {
        const open = (data: Record<string, unknown> | undefined) => {
            const slug = typeof data?.slug === 'string' ? data.slug : null;

            switch (data?.type) {
                case 'devotional':
                    return slug && router.push(`/renungan/${slug}`);
                case 'announcement':
                    return slug && router.push(`/pengumuman/${slug}`);
                case 'event':
                    return slug && router.push(`/kegiatan/${slug}`);
                case 'prayer':
                    return router.push('/riwayat-doa');
                case 'live':
                    // The live player is at the top of Beranda.
                    return router.push('/');
                case 'screen':
                    return (
                        typeof data.screen === 'string' &&
                        router.push(data.screen as Href)
                    );
            }
        };

        if (Platform.OS === 'web') {
            return;
        }

        const last = Notifications.getLastNotificationResponse();
        if (last) {
            open(last.notification.request.content.data);
        }

        const subscription =
            Notifications.addNotificationResponseReceivedListener((response) =>
                open(response.notification.request.content.data),
            );

        return () => subscription.remove();
    }, []);
}

/**
 * A page that breaks shows this instead of closing the app.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
    const c = usePalette();
    const [code] = useState(() => reportError(error));

    useEffect(() => {
        void SplashScreen.hideAsync();
    }, []);

    return (
        <View
            style={{
                flex: 1,
                justifyContent: 'center',
                padding: space.xl,
                backgroundColor: c.background,
            }}
        >
            <Band>
                <Heading color={c.bandText}>Halaman ini bermasalah</Heading>
                <Body muted>{`Sudah kami catat dengan kode ${code}.`}</Body>
                <Button title="Coba lagi" onPress={() => void retry()} />
                <Button
                    title="Ke Beranda"
                    variant="outline"
                    onPress={() => {
                        router.replace('/');
                        void retry();
                    }}
                />
            </Band>
        </View>
    );
}

function UpdateGate({ children }: { children: React.ReactNode }) {
    const config = useAppConfig();
    const c = usePalette();
    const version = Application.nativeApplicationVersion ?? '1.0.0';
    const app = config.data?.app;
    const offered = useRef(false);
    const store = app
        ? Platform.OS === 'ios'
            ? app.storeUrls.ios
            : app.storeUrls.android
        : null;
    const required = !!app && isOlder(version, app.minVersion);

    // A newer version that is not required: offer it once per launch.
    useEffect(() => {
        if (
            !app ||
            !store ||
            required ||
            offered.current ||
            !isOlder(version, app.latestVersion)
        ) {
            return;
        }

        offered.current = true;
        Alert.alert(
            'Versi baru tersedia',
            `Aplikasi GGP Elim versi ${app.latestVersion} sudah tersedia.`,
            [
                { text: 'Nanti', style: 'cancel' },
                {
                    text: 'Perbarui',
                    onPress: () => void Linking.openURL(store),
                },
            ],
        );
    }, [app, store, required, version]);

    // This page comes in place of everything, the start screen included.
    useEffect(() => {
        if (required) void SplashScreen.hideAsync();
    }, [required]);

    if (app && required) {
        return (
            <View
                style={{
                    flex: 1,
                    justifyContent: 'center',
                    padding: space.xl,
                }}
            >
                <Band>
                    <Label>Pembaruan diperlukan</Label>
                    <Heading color={c.bandText}>
                        Perbarui aplikasi GGP Elim
                    </Heading>
                    <Body muted>
                        Versi {version} sudah tidak didukung. Silakan perbarui
                        ke versi {app.latestVersion}.
                    </Body>
                    {store ? (
                        <Button
                            title="Perbarui"
                            onPress={() => void Linking.openURL(store)}
                        />
                    ) : null}
                </Band>
            </View>
        );
    }

    return <>{children}</>;
}

function Navigation() {
    const c = usePalette();
    useNotificationLinks();
    useVisits();

    const { placed } = usePortal();

    useEffect(() => keepRunning(), []);

    return (
        <Stack screenOptions={headerOptions(c)}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="staf" options={{ headerShown: false }} />
            <Stack.Screen name="pelayan" options={{ headerShown: false }} />
            <Stack.Screen
                name="akses"
                options={{
                    headerShown: false,
                    // At the start it is simply there.
                    animation: placed ? 'fade' : 'none',
                }}
            />
            <Stack.Screen name="tim/[id]" options={{ title: 'Tim' }} />
            <Stack.Screen
                name="dasbor"
                options={{ title: 'Dasbor pimpinan' }}
            />
            <Stack.Screen name="kpi/[id]" options={{ title: 'Laporan KPI' }} />
            <Stack.Screen
                name="jadwal-tim/[id]/index"
                options={{ title: 'Jadwal tim' }}
            />
            <Stack.Screen
                name="jadwal-tim/[id]/izin"
                options={{ title: 'Izin tim' }}
            />
            <Stack.Screen
                name="renungan/[slug]"
                options={{ title: 'Renungan' }}
            />
            <Stack.Screen
                name="kegiatan/[slug]"
                options={{ title: 'Kegiatan' }}
            />
            <Stack.Screen
                name="pengumuman/[slug]"
                options={{ title: 'Pengumuman' }}
            />
            <Stack.Screen name="galeri/index" options={{ title: 'Galeri' }} />
            <Stack.Screen name="galeri/[slug]" options={{ title: 'Album' }} />
            <Stack.Screen
                name="kesaksian/index"
                options={{ title: 'Kesaksian' }}
            />
            <Stack.Screen
                name="kesaksian/kirim"
                options={{ title: 'Bagikan kesaksian' }}
            />
            <Stack.Screen name="halaman/[page]" options={{ title: '' }} />
            <Stack.Screen name="masuk" options={{ headerShown: false }} />
            <Stack.Screen name="daftar" options={{ headerShown: false }} />
            <Stack.Screen name="profil" options={{ title: 'Profil saya' }} />
            <Stack.Screen
                name="profil-pelayan"
                options={{ title: 'Profil pelayan' }}
            />
            <Stack.Screen name="pengaturan" options={{ title: 'Akun' }} />
            <Stack.Screen
                name="riwayat-pelayanan"
                options={{ title: 'Riwayat pelayanan' }}
            />
            <Stack.Screen
                name="riwayat-doa"
                options={{ title: 'Riwayat doa' }}
            />
            <Stack.Screen name="notifikasi" options={{ title: 'Notifikasi' }} />
            <Stack.Screen
                name="pelayanan/doa"
                options={{ title: 'Doa mingguan' }}
            />
            <Stack.Screen
                name="pelayanan/pendaftaran"
                options={{ title: 'Pendaftaran jemaat' }}
            />
        </Stack>
    );
}

/** New personal notifications, on whatever page is open. */
function Banners() {
    const { user } = useSession();

    return user ? <IslandNews key={user.id} /> : null;
}

// The first page takes over from the splash screen without a white flash.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    const c = usePalette();

    const base = c.dark ? DarkTheme : DefaultTheme;
    const theme = {
        ...base,
        colors: {
            ...base.colors,
            primary: c.flame,
            background: c.background,
            card: c.background,
            text: c.text,
            border: c.border,
        },
    };

    return (
        <QueryClientProvider client={queryClient}>
            <SessionProvider>
                <GlassLevelProvider>
                    <ThemeProvider value={theme}>
                        <View
                            style={{ flex: 1, backgroundColor: c.background }}
                        >
                            <StatusBar style={c.dark ? 'light' : 'dark'} />
                            <UpdateGate>
                                <PortalProvider>
                                    <Navigation />
                                    <UploadTray />
                                    <Banners />
                                    <PermissionSheet />
                                    <SessionGuard />
                                    <PortalHost />
                                    <Dialogs />
                                    <Island />
                                    <StartCover />
                                </PortalProvider>
                            </UpdateGate>
                        </View>
                    </ThemeProvider>
                </GlassLevelProvider>
            </SessionProvider>
        </QueryClientProvider>
    );
}
