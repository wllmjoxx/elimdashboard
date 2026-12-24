import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    Screen,
    PageTop,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { AttendanceDuty } from '@/lib/types';
import { space, usePalette } from '@/theme';

type Coords = {
    latitude: number;
    longitude: number;
    accuracy: number | null;
    mocked: boolean;
};

/** Own location, or null when not allowed (WiFi gereja can still count). */
async function locate(): Promise<Coords | null> {
    const permission = await Location.requestForegroundPermissionsAsync();

    if (!permission.granted) return null;

    const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
    });

    return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        // Android flags positions from "fake GPS" apps; the server refuses them.
        mocked: position.mocked === true,
    };
}

/**
 * "Siap bertugas" and check-in at church (GPS within the radius, or WiFi).
 */
export default function AttendanceScreen() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const query = useQuery({
        queryKey: ['my-attendance'],
        queryFn: () => api<{ duties: AttendanceDuty[] }>('/pelayanan/absen'),
        staleTime: 0,
    });
    const done = (data: { message: string }) => {
        setMessage(data.message);
        void queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
    };
    const confirm = useMutation({
        mutationFn: (id: number) =>
            api<{ message: string }>(`/pelayanan/absen/${id}/siap`, {
                method: 'POST',
            }),
        onSuccess: done,
    });
    const checkIn = useMutation({
        mutationFn: async (id: number) =>
            api<{ message: string }>(`/pelayanan/absen/${id}`, {
                method: 'POST',
                body: (await locate()) ?? {},
            }),
        onSuccess: done,
    });

    if (query.isPending) return <Loading />;
    if (!query.data)
        return (
            <Screen top>
                <PageTop title="Absen" subtitle="Pelayanan" close />
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const failed = checkIn.error ?? confirm.error;

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <PageTop title="Absen" subtitle="Pelayanan" close />
            <Body muted>
                Absen dibuka 1 jam sebelum jam harus tiba. Harus di gereja
                (maks. 50 m) atau tersambung WiFi gereja.
            </Body>
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failed ? <ErrorState error={failed} /> : null}
            {query.data.duties.length === 0 ? (
                <Empty>Tidak ada tugas dalam dua minggu ke depan.</Empty>
            ) : null}
            {query.data.duties.map((duty) => (
                <Panel
                    key={duty.assignmentId}
                    tone={duty.canCheckIn ? 'flame' : 'plain'}
                >
                    <Label color={c.gold}>
                        {duty.dateLabel} · {duty.statusLabel}
                    </Label>
                    <Heading size={20}>{duty.position}</Heading>
                    <Body muted>
                        {duty.team} · {duty.event} {duty.startsAt}
                    </Body>
                    <Body>
                        Harus tiba {duty.arriveBy} · absen dibuka {duty.opensAt}
                    </Body>
                    {duty.checkin ? (
                        <Body muted>
                            Absen {duty.checkin.time}
                            {duty.checkin.lateMinutes > 0
                                ? ` · telat ${duty.checkin.lateMinutes} menit`
                                : ''}
                        </Body>
                    ) : null}
                    {duty.confirmed ? <Body muted>✓ Siap bertugas</Body> : null}
                    <View style={{ gap: space.sm }}>
                        {duty.canConfirm ? (
                            <Button
                                title="Siap bertugas"
                                variant="outline"
                                loading={
                                    confirm.isPending &&
                                    confirm.variables === duty.assignmentId
                                }
                                onPress={() =>
                                    confirm.mutate(duty.assignmentId)
                                }
                            />
                        ) : null}
                        {duty.canCheckIn ? (
                            <Button
                                title="Absen sekarang"
                                loading={
                                    checkIn.isPending &&
                                    checkIn.variables === duty.assignmentId
                                }
                                onPress={() =>
                                    checkIn.mutate(duty.assignmentId)
                                }
                            />
                        ) : null}
                    </View>
                </Panel>
            ))}
        </Screen>
    );
}
