import {
    focusManager,
    QueryClient,
    QueryClientProvider,
} from '@tanstack/react-query';
import * as Application from 'expo-application';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { type Href, router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';

import { Band, Body, Button, Heading, Label } from '@/components/ui';
import { isOlder } from '@/lib/api';
import { useAppConfig } from '@/lib/config';
import { PortalProvider } from '@/lib/portal';
import { SessionProvider } from '@/lib/session';
import { space, usePalette } from '@/theme';

// Cached content shows instantly and refreshes in the background; only one
// retry so a server under load is not hammered by hundreds of phones.
const queryClient = new QueryClient({
    defaultOptions: {
        queries: { staleTime: 60_000, gcTime: 30 * 60_000, retry: 1 },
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
                case 'screen':
                    return (
                        typeof data.screen === 'string' &&
                        router.push(data.screen as Href)
                    );
            }
        };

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

function UpdateGate({ children }: { children: React.ReactNode }) {
    const config = useAppConfig();
    const c = usePalette();
    const version = Application.nativeApplicationVersion ?? '1.0.0';
    const app = config.data?.app;

    if (app && isOlder(version, app.minVersion)) {
        const store =
            Platform.OS === 'ios' ? app.storeUrls.ios : app.storeUrls.android;

        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: c.background,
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

    return (
        <Stack
            screenOptions={{
                headerStyle: { backgroundColor: c.background },
                headerTintColor: c.text,
                headerTitleStyle: { fontWeight: '800' },
                headerShadowVisible: false,
                headerBackTitle: 'Kembali',
                contentStyle: { backgroundColor: c.background },
            }}
        >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="pelayan" options={{ headerShown: false }} />
            <Stack.Screen
                name="akses"
                options={{ title: 'Masuk sebagai', headerBackVisible: false }}
            />
            <Stack.Screen name="tim/[id]" options={{ title: 'Tim' }} />
            <Stack.Screen
                name="dasbor"
                options={{ title: 'Dasbor Pimpinan' }}
            />
            <Stack.Screen name="kpi/[id]" options={{ title: 'Laporan KPI' }} />
            <Stack.Screen
                name="jadwal-tim/[id]/index"
                options={{ title: 'Jadwal Tim' }}
            />
            <Stack.Screen
                name="jadwal-tim/[id]/izin"
                options={{ title: 'Izin Tim' }}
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
                name="pengumuman/index"
                options={{ title: 'Pengumuman' }}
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
                options={{ title: 'Bagikan Kesaksian' }}
            />
            <Stack.Screen name="halaman/[page]" options={{ title: '' }} />
            <Stack.Screen
                name="masuk"
                options={{ title: 'Masuk', presentation: 'modal' }}
            />
            <Stack.Screen name="daftar" options={{ title: 'Daftar Akun' }} />
            <Stack.Screen name="profil" options={{ title: 'Profil Saya' }} />
            <Stack.Screen
                name="riwayat-doa"
                options={{ title: 'Riwayat Doa' }}
            />
            <Stack.Screen name="notifikasi" options={{ title: 'Notifikasi' }} />
            <Stack.Screen
                name="pelayanan/doa"
                options={{ title: 'Doa Mingguan' }}
            />
            <Stack.Screen
                name="pelayanan/pendaftaran"
                options={{ title: 'Pendaftaran Jemaat' }}
            />
        </Stack>
    );
}

export default function RootLayout() {
    return (
        <QueryClientProvider client={queryClient}>
            <SessionProvider>
                <StatusBar style="auto" />
                <UpdateGate>
                    <PortalProvider>
                        <Navigation />
                    </PortalProvider>
                </UpdateGate>
            </SessionProvider>
        </QueryClientProvider>
    );
}
