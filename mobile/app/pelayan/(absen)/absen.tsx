import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TimeField } from '@/components/date-picker';
import { DutyCard, TimeCells } from '@/components/duty-card';
import { Sheet } from '@/components/sheet';
import { PageTop } from '@/components/top-bar';
import {
    Button,
    Empty,
    ErrorState,
    Field,
    Loading,
    Notice,
    Screen,
    SectionTitle,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import { allow, useMissing } from '@/lib/permissions';
import { whereAmI } from '@/lib/check-in';
import type { AttendanceDuty, CheckInCheck } from '@/lib/types';
import { sf, space, usePalette } from '@/theme';

const clock = (time: string) => time.replace(':', '.');

/**
 * Check-in at church. "Absen" first shows the duty, the place and the WiFi
 * as they are now; only when they are right can it be sent.
 */
export default function AttendanceScreen() {
    const [message, setMessage] = useState<string | null>(null);
    const [checking, setChecking] = useState<AttendanceDuty | null>(null);
    const [asking, setAsking] = useState<AttendanceDuty | null>(null);
    const query = useQuery({
        queryKey: ['my-attendance'],
        queryFn: () => api<{ duties: AttendanceDuty[] }>('/pelayanan/absen'),
        staleTime: 0,
    });
    const duties = query.data?.duties ?? [];
    const open = duties.filter((duty) => duty.canCheckIn);
    // Missed, but maybe only forgotten: asked for afterwards.
    const missed = duties.filter(
        (duty) => duty.canRequest || (duty.request && !duty.checkin),
    );
    const others = duties.filter(
        (duty) => !duty.canCheckIn && !missed.includes(duty),
    );

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <PageTop title="Absen" />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}
            {query.data && duties.length === 0 ? (
                <Empty icon="location-outline">Belum ada jadwal absen</Empty>
            ) : null}

            {open.length > 0 ? <SectionTitle>Absen dibuka</SectionTitle> : null}
            {open.map((duty) => (
                <DutyCard
                    key={duty.assignmentId}
                    dateLabel={duty.dateLabel}
                    title={duty.position}
                    detail={`${duty.team ?? ''} · ${duty.event}`}
                >
                    <Times duty={duty} />
                    <Button
                        title="Absen"
                        icon="location"
                        onPress={() => {
                            setMessage(null);
                            setChecking(duty);
                        }}
                    />
                </DutyCard>
            ))}

            {missed.length > 0 ? (
                <SectionTitle>Belum absen</SectionTitle>
            ) : null}
            {missed.map((duty) => (
                <DutyCard
                    key={duty.assignmentId}
                    dateLabel={duty.dateLabel}
                    title={duty.position}
                    detail={`${duty.team ?? ''} · ${duty.event}`}
                    status={
                        duty.request?.status === 'rejected'
                            ? `Ditolak: ${duty.request.note ?? ''}`
                            : duty.statusLabel
                    }
                    statusTone={
                        duty.request?.status === 'pending' ? 'flame' : 'danger'
                    }
                >
                    {duty.canRequest ? (
                        <Button
                            title="Ajukan absen manual"
                            variant="outline"
                            icon="create-outline"
                            onPress={() => {
                                setMessage(null);
                                setAsking(duty);
                            }}
                        />
                    ) : null}
                </DutyCard>
            ))}

            {others.length > 0 ? (
                <SectionTitle>
                    {open.length > 0 ? 'Tugas lain' : 'Tugas terdekat'}
                </SectionTitle>
            ) : null}
            {others.map((duty) => (
                <DutyCard
                    key={duty.assignmentId}
                    dateLabel={duty.dateLabel}
                    title={duty.position}
                    detail={`${duty.team ?? ''} · ${duty.event}`}
                    status={
                        duty.status === 'upcoming'
                            ? undefined
                            : duty.statusLabel
                    }
                    statusTone={
                        duty.status === 'present'
                            ? 'success'
                            : duty.status === 'absent'
                              ? 'danger'
                              : 'muted'
                    }
                >
                    <Times duty={duty} />
                    {duty.status === 'upcoming' ? (
                        <Button
                            title={`Dibuka pukul ${clock(duty.opensAt)}`}
                            variant="outline"
                            icon="lock-closed-outline"
                            onPress={() => {
                                setMessage(null);
                                setChecking(duty);
                            }}
                        />
                    ) : null}
                </DutyCard>
            ))}

            <ManualSheet
                key={asking?.assignmentId}
                duty={asking}
                onClose={() => setAsking(null)}
                onDone={(text) => {
                    setMessage(text);
                    setAsking(null);
                }}
            />
            <CheckInSheet
                duty={checking}
                onClose={() => setChecking(null)}
                onDone={(text) => {
                    setMessage(text);
                    setChecking(null);
                }}
            />
        </Screen>
    );
}

/** "Lupa absen": a leader decides whether this duty counts after all. */
function ManualSheet({
    duty,
    onClose,
    onDone,
}: {
    duty: AttendanceDuty | null;
    onClose: () => void;
    onDone: (message: string) => void;
}) {
    const queryClient = useQueryClient();
    const [arrived, setArrived] = useState(duty?.arriveBy ?? '');
    const [reason, setReason] = useState('');
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>(
                `/pelayanan/absen/${duty!.assignmentId}/manual`,
                {
                    method: 'POST',
                    body: { arrived_at: arrived, reason },
                },
            ),
        onSuccess: (data) => {
            void queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
            onDone(data.message);
        },
    });
    const error = send.error instanceof ApiError ? send.error : null;

    return (
        <Sheet
            open={!!duty}
            onClose={onClose}
            title="Absen manual"
            detail={duty ? `${duty.position}, ${duty.dateLabel}` : undefined}
            footer={
                <Button
                    title="Kirim"
                    disabled={!arrived || reason.trim().length < 5}
                    loading={send.isPending}
                    onPress={() => send.mutate()}
                />
            }
        >
            <TimeField
                label="Jam tiba"
                value={arrived}
                onChangeText={setArrived}
                error={error?.field('arrived_at')}
            />
            <Field
                label="Alasan"
                hint="Contoh: HP habis baterai"
                value={reason}
                onChangeText={setReason}
                error={error?.field('reason') ?? error?.field('assignment')}
            />
            {error && !Object.keys(error.errors).length ? (
                <Notice tone="error" island>
                    {error.message}
                </Notice>
            ) : null}
        </Sheet>
    );
}

function Times({ duty }: { duty: AttendanceDuty }) {
    return (
        <TimeCells
            cells={[
                { label: 'Absen dibuka', value: clock(duty.opensAt) },
                {
                    label: 'Harus tiba',
                    value: clock(duty.arriveBy),
                    strong: true,
                },
                duty.checkin
                    ? { label: 'Anda absen', value: clock(duty.checkin.time) }
                    : { label: 'Ibadah', value: clock(duty.startsAt) },
            ]}
        />
    );
}

function CheckInSheet({
    duty,
    onClose,
    onDone,
}: {
    duty: AttendanceDuty | null;
    onClose: () => void;
    onDone: (message: string) => void;
}) {
    const queryClient = useQueryClient();
    // Keeps the last duty while the sheet slides away.
    const [last, setLast] = useState<AttendanceDuty | null>(null);
    if (duty && duty !== last) setLast(duty);
    const shown = duty ?? last;
    const check = useQuery({
        queryKey: ['check-in', shown?.assignmentId],
        queryFn: async () => {
            const result = await api<CheckInCheck>(
                `/pelayanan/absen/${shown!.assignmentId}/cek`,
                { method: 'POST', body: await whereAmI() },
            );

            return { result };
        },
        enabled: !!duty,
        staleTime: 0,
        gcTime: 0,
        retry: false,
    });
    const send = useMutation({
        // The place is read again: what counts is where the phone is now.
        mutationFn: async () =>
            api<{ message: string }>(
                `/pelayanan/absen/${shown!.assignmentId}`,
                { method: 'POST', body: await whereAmI() },
            ),
        onSuccess: (data) => {
            void queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
            onDone(data.message);
        },
    });
    const result = check.data?.result;
    const busy = check.isFetching;
    const { missing, check: look } = useMissing(['location']);

    return (
        <Sheet
            open={!!duty}
            onClose={() => {
                send.reset();
                onClose();
            }}
            title="Periksa sebelum absen"
            detail={
                shown
                    ? `${shown.position}, ${shown.event} ${clock(shown.startsAt)}`
                    : undefined
            }
            footer={
                <View style={{ flexDirection: 'row', gap: space.md }}>
                    <View style={{ flex: 1 }}>
                        <Button
                            title="Periksa ulang"
                            variant="outline"
                            disabled={busy}
                            onPress={() => {
                                send.reset();
                                void check.refetch();
                            }}
                        />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Button
                            title="Absen"
                            disabled={busy || !result?.canCheckIn}
                            loading={send.isPending}
                            onPress={() => send.mutate()}
                        />
                    </View>
                </View>
            }
        >
            {missing?.length ? (
                <Button
                    title="Izinkan lokasi"
                    icon="location-outline"
                    onPress={() =>
                        void allow('location')
                            .then(look)
                            .then(() => check.refetch())
                    }
                />
            ) : null}
            <CheckRows
                enough={result?.canCheckIn}
                rows={[
                    {
                        icon: 'calendar-outline',
                        title: 'Jadwal',
                        ok: busy ? null : result?.schedule.ok,
                        text: result?.schedule.message,
                    },
                    {
                        icon: 'location-outline',
                        title: 'Lokasi sekarang',
                        ok: busy ? null : result?.location.ok,
                        text: result?.location.message,
                    },
                    {
                        icon: 'wifi-outline',
                        title: 'WiFi',
                        plain: true,
                        ok: busy ? null : result?.wifi.ok,
                    },
                ]}
            />
            {check.isError ? <ErrorState error={check.error} /> : null}
            {send.isError ? <ErrorState error={send.error} /> : null}
            {result && !busy && !result.canCheckIn && result.schedule.ok ? (
                <Notice>
                    Cukup salah satu: berada di gereja, atau tersambung ke WiFi
                    gereja.
                </Notice>
            ) : null}
        </Sheet>
    );
}

function CheckRows({
    rows,
    enough = false,
}: {
    /** Place or WiFi is enough: the other one is then no problem. */
    enough?: boolean;
    rows: {
        icon: keyof typeof Ionicons.glyphMap;
        title: string;
        /** null while it is being read. */
        ok: boolean | null | undefined;
        text?: string;
        /** Only the mark, no words under the title. */
        plain?: boolean;
    }[];
}) {
    const c = usePalette();

    return (
        <View
            style={{
                borderRadius: 22,
                overflow: 'hidden',
                backgroundColor: c.card,
            }}
        >
            {rows.map((row, index) => (
                <View
                    key={row.icon}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                        padding: space.lg,
                        borderTopWidth: index ? StyleSheet.hairlineWidth : 0,
                        borderTopColor: c.border,
                    }}
                >
                    <Ionicons name={row.icon} size={23} color={c.text} />
                    <View style={{ flex: 1, gap: 2 }}>
                        <Text
                            style={{
                                ...sf.uiBold,
                                fontSize: 16,
                                letterSpacing: -0.3,
                                color: c.text,
                            }}
                        >
                            {row.title}
                        </Text>
                        {row.text || (row.ok === null && !row.plain) ? (
                            <Text
                                style={{
                                    ...sf.body,
                                    fontSize: 14,
                                    lineHeight: 19,
                                    color: c.muted,
                                }}
                            >
                                {row.ok === null
                                    ? 'Sedang diperiksa…'
                                    : row.text}
                            </Text>
                        ) : null}
                    </View>
                    <Ionicons
                        name={
                            row.ok === null
                                ? 'ellipsis-horizontal'
                                : row.ok
                                  ? 'checkmark-circle'
                                  : 'close-circle'
                        }
                        size={24}
                        color={
                            row.ok === null
                                ? c.tertiary
                                : row.ok
                                  ? c.success
                                  : enough
                                    ? c.tertiary
                                    : c.cross
                        }
                    />
                </View>
            ))}
        </View>
    );
}
