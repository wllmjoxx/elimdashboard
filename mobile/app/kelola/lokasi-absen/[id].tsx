import NetInfo from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';

import {
    Actions,
    Button,
    ErrorState,
    Field,
    Loading,
    Notice,
    Screen,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { kelola, type Saved } from '@/lib/kelola';

type Data = {
    site: {
        name: string;
        latitude: number;
        longitude: number;
        radius_m: number;
        max_accuracy_m: number;
        wifi_ips: string;
    } | null;
    currentIp: string;
    defaults: { radius_m: number; max_accuracy_m: number };
};

// iOS only reads the Wi-Fi name when asked to (and with location allowed).
NetInfo.configure({ shouldFetchWiFiSSID: true });

/** One check-in site: GPS point with a radius, and the church WiFi. */
export default function SiteForm() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const isNew = id === 'baru';
    const queryClient = useQueryClient();
    const form = useQuery({
        queryKey: ['kelola', 'lokasi-form', id],
        queryFn: () =>
            kelola<Data>(isNew ? '/lokasi-absen/baru' : `/lokasi-absen/${id}`),
    });
    const [values, setValues] = useState({
        name: '',
        latitude: '',
        longitude: '',
        radius_m: '',
        max_accuracy_m: '',
        wifi_ips: '',
    });
    const [locating, setLocating] = useState(false);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const d = form.data;
        if (!d) return;
        setValues({
            name: d.site?.name ?? '',
            latitude: d.site ? String(d.site.latitude) : '',
            longitude: d.site ? String(d.site.longitude) : '',
            radius_m: String(d.site?.radius_m ?? d.defaults.radius_m),
            max_accuracy_m: String(
                d.site?.max_accuracy_m ?? d.defaults.max_accuracy_m,
            ),
            wifi_ips: d.site?.wifi_ips ?? '',
        });
    }, [form.data]);

    const set = (key: keyof typeof values) => (text: string) =>
        setValues((v) => ({ ...v, [key]: text }));

    const [reading, setReading] = useState(false);

    const addIp = (ip: string) =>
        setValues((v) =>
            v.wifi_ips.split(/[\s,]+/).includes(ip)
                ? v
                : {
                      ...v,
                      wifi_ips: [v.wifi_ips.trim(), ip]
                          .filter(Boolean)
                          .join('\n'),
                  },
        );

    // The server sees the network's public IP, so that is what gets saved;
    // the Wi-Fi name is only shown so the admin can check the network.
    const fromWifi = async () => {
        setReading(true);
        try {
            if (Platform.OS !== 'web')
                await Location.requestForegroundPermissionsAsync();
            // Asked separately so the form keeps what was typed.
            const [net, fresh] = await Promise.all([
                NetInfo.fetch('wifi'),
                kelola<Data>('/lokasi-absen/baru').catch(() => null),
            ]);
            const ip = fresh?.currentIp ?? form.data?.currentIp;
            if (!ip) return;
            if (net.type !== 'wifi' && Platform.OS !== 'web') {
                Alert.alert(
                    'Belum konek Wi-Fi',
                    'Sambungkan HP ke Wi-Fi gereja dulu, lalu coba lagi.',
                );
                return;
            }
            const ssid =
                net.type === 'wifi' && net.details.ssid
                    ? net.details.ssid
                    : 'tidak terbaca';
            const text = `Wi-Fi: ${ssid}\nIP: ${ip}\n\nBener ini Wi-Fi gereja?`;
            if (Platform.OS === 'web') {
                if (window.confirm(text)) addIp(ip);
                return;
            }
            Alert.alert('Cek Wi-Fi', text, [
                { text: 'Bukan', style: 'cancel' },
                { text: 'Ya, pakai', onPress: () => addIp(ip) },
            ]);
        } finally {
            setReading(false);
        }
    };

    const here = async () => {
        setLocating(true);
        try {
            const { status } =
                await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') return;
            const position = await Location.getCurrentPositionAsync({
                accuracy: Location.Accuracy.High,
            });
            setValues((v) => ({
                ...v,
                latitude: position.coords.latitude.toFixed(6),
                longitude: position.coords.longitude.toFixed(6),
            }));
        } finally {
            setLocating(false);
        }
    };

    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            await kelola<Saved>(
                isNew ? '/lokasi-absen' : `/lokasi-absen/${id}`,
                { method: isNew ? 'POST' : 'PUT', body: values },
            );
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'lokasi'],
            });
            router.back();
        } catch (e) {
            setError(
                e instanceof ApiError ? e : new ApiError('Gagal menyimpan.', 0),
            );
        } finally {
            setBusy(false);
        }
    };

    if (form.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (form.isError)
        return (
            <Screen>
                <ErrorState
                    error={form.error}
                    onRetry={() => void form.refetch()}
                />
            </Screen>
        );

    return (
        <Screen>
            <Stack.Screen
                options={{ title: isNew ? 'Lokasi baru' : 'Ubah lokasi' }}
            />
            <Field
                label="Nama"
                placeholder="Gedung gereja"
                value={values.name}
                onChangeText={set('name')}
                error={error?.field('name')}
            />
            <Notice>
                Paling gampang: berdiri di gereja, lalu tekan "Pakai lokasi
                saya".
            </Notice>
            <Button
                variant="outline"
                icon="locate-outline"
                title="Pakai lokasi saya"
                loading={locating}
                onPress={() => void here()}
            />
            <Field
                label="Latitude"
                value={values.latitude}
                onChangeText={set('latitude')}
                keyboardType="numbers-and-punctuation"
                error={error?.field('latitude')}
            />
            <Field
                label="Longitude"
                value={values.longitude}
                onChangeText={set('longitude')}
                keyboardType="numbers-and-punctuation"
                error={error?.field('longitude')}
            />
            <Field
                label="Radius (meter)"
                value={values.radius_m}
                onChangeText={set('radius_m')}
                keyboardType="number-pad"
                error={error?.field('radius_m')}
            />
            <Field
                label="Akurasi GPS minimal (meter)"
                value={values.max_accuracy_m}
                onChangeText={set('max_accuracy_m')}
                keyboardType="number-pad"
                error={error?.field('max_accuracy_m')}
            />
            <Field
                label="IP WiFi gereja"
                placeholder="Opsional"
                multiline
                value={values.wifi_ips}
                onChangeText={set('wifi_ips')}
                autoCapitalize="none"
                error={error?.field('wifi_ips')}
                hint="Satu IP per baris. Absen lewat WiFi ini juga sah."
            />
            {form.data?.currentIp ? (
                <Actions>
                    <Button
                        size="sm"
                        variant="outline"
                        icon="wifi-outline"
                        title="Ambil IP dari Wi-Fi ini"
                        loading={reading}
                        onPress={() => void fromWifi()}
                    />
                </Actions>
            ) : null}
            <Button title="Simpan" loading={busy} onPress={() => void save()} />
        </Screen>
    );
}
