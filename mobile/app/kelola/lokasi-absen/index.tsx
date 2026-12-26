import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import {
    Empty,
    ErrorState,
    HeaderButton,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
    TrashButton,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Site = {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    radius_m: number;
    wifi_ips: string;
    wifi_macs: string;
};

/** Kelola › Lokasi absen: where servants may check in. */
export default function SitesAdmin() {
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const list = useQuery({
        queryKey: ['kelola', 'lokasi'],
        queryFn: () => kelola<{ sites: Site[] }>('/lokasi-absen'),
    });

    const remove = async (site: Site) => {
        try {
            const saved = await kelola<Saved>(`/lokasi-absen/${site.id}`, {
                method: 'DELETE',
            });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'lokasi'],
            });
        } catch (e) {
            setFailure(errorText(e));
        }
    };

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen
                options={{
                    title: 'Lokasi absen',
                    headerRight: () => (
                        <HeaderButton
                            icon="add"
                            label="Lokasi baru"
                            onPress={() =>
                                router.push('/kelola/lokasi-absen/baru')
                            }
                        />
                    ),
                }}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data?.sites.length === 0 ? (
                <Empty>
                    Belum ada lokasi. Tambah dulu supaya pelayan bisa absen.
                </Empty>
            ) : null}
            {list.data && list.data.sites.length > 0 ? (
                <MenuList>
                    {list.data.sites.map((site) => (
                        <MenuItem
                            key={site.id}
                            icon="location-outline"
                            title={site.name}
                            detail={`Radius ${site.radius_m} m${site.wifi_macs || site.wifi_ips ? ' · WiFi gereja' : ''} · ${site.latitude.toFixed(5)}, ${site.longitude.toFixed(5)}`}
                            onPress={() =>
                                router.push(`/kelola/lokasi-absen/${site.id}`)
                            }
                            accessory={
                                <TrashButton
                                    label={`Hapus ${site.name}`}
                                    onPress={() =>
                                        confirm(
                                            'Hapus lokasi?',
                                            `${site.name} akan dihapus.`,
                                            'Hapus',
                                            () => void remove(site),
                                        )
                                    }
                                />
                            }
                        />
                    ))}
                </MenuList>
            ) : null}
        </Screen>
    );
}
