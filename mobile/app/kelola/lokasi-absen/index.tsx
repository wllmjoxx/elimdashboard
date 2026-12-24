import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    HeaderButton,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Site = {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    radius_m: number;
    wifi_ips: string;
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
            {failure ? <Notice tone="error">{failure}</Notice> : null}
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
            {list.data?.sites.map((site) => (
                <Panel
                    key={site.id}
                    onPress={() =>
                        router.push(`/kelola/lokasi-absen/${site.id}`)
                    }
                >
                    <Actions>
                        <Pill tone="sky">Radius {site.radius_m} m</Pill>
                        {site.wifi_ips ? (
                            <Pill tone="success">WiFi gereja</Pill>
                        ) : null}
                    </Actions>
                    <Heading size={17}>{site.name}</Heading>
                    <Body muted size={13}>
                        {site.latitude.toFixed(5)}, {site.longitude.toFixed(5)}
                    </Body>
                    <Actions>
                        <Button
                            size="sm"
                            variant="danger"
                            icon="trash-outline"
                            title="Hapus"
                            onPress={() =>
                                confirm(
                                    'Hapus lokasi?',
                                    `${site.name} akan dihapus.`,
                                    'Hapus',
                                    () => void remove(site),
                                )
                            }
                        />
                    </Actions>
                </Panel>
            ))}
        </Screen>
    );
}
