import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DutyCard, TimeCells } from '@/components/duty-card';
import { LeaveSheet } from '@/components/leave-sheet';
import { SwitchSheet } from '@/components/switch-sheet';
import { PageTop } from '@/components/top-bar';
import {
    Body,
    Button,
    Empty,
    ErrorState,
    Heading,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Screen,
    SectionTitle,
} from '@/components/ui';
import { api } from '@/lib/api';
import type { AttendanceDuty, Duty, MySchedule } from '@/lib/types';
import { space } from '@/theme';

const clock = (time: string) => time.replace(':', '.');

/** "Hari ini", "Besok", "5 hari lagi". */
function until(date?: string): string | undefined {
    if (!date) return undefined;

    const [year, month, day] = date.split('-').map(Number);
    const now = new Date();
    const days = Math.round(
        (new Date(year!, month! - 1, day).getTime() -
            new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate(),
            ).getTime()) /
            86_400_000,
    );

    return days <= 0 ? 'Hari ini' : days === 1 ? 'Besok' : `${days} hari lagi`;
}

/**
 * Own duties, nearest first, with what to do about them. Izin, the team's
 * month and past requests open from buttons.
 */
export default function MyScheduleScreen() {
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [switching, setSwitching] = useState<Duty | null>(null);
    const [leaving, setLeaving] = useState(false);
    const query = useQuery({
        queryKey: ['my-schedule'],
        queryFn: () => api<MySchedule>('/pelayanan/jadwal'),
        staleTime: 0,
    });
    // Whether the person already said they will come.
    const attendance = useQuery({
        queryKey: ['my-attendance'],
        queryFn: () => api<{ duties: AttendanceDuty[] }>('/pelayanan/absen'),
        staleTime: 0,
    });
    const done = (text: string) => {
        setMessage(text);
        setSwitching(null);
        setLeaving(false);
        void queryClient.invalidateQueries({ queryKey: ['my-schedule'] });
        void queryClient.invalidateQueries({ queryKey: ['my-attendance'] });
    };
    const answer = useMutation({
        mutationFn: ({
            id,
            decision,
        }: {
            id: number;
            decision: 'accept' | 'decline';
        }) =>
            api<{ message: string }>(`/pelayanan/jadwal/tukar/${id}/jawab`, {
                method: 'POST',
                body: { decision },
            }),
        onSuccess: (data) => done(data.message),
    });
    const confirm = useMutation({
        mutationFn: (id: number) =>
            api<{ message: string }>(`/pelayanan/absen/${id}/siap`, {
                method: 'POST',
            }),
        onSuccess: (data) => done(data.message),
    });
    const data = query.data;
    const past = (data?.leaves.length ?? 0) + (data?.outgoing.length ?? 0);
    const failed = answer.error ?? confirm.error;

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => {
                void query.refetch();
                void attendance.refetch();
            }}
        >
            <PageTop title="Jadwal" />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failed ? <ErrorState error={failed} /> : null}
            {query.isPending ? <Loading /> : null}
            {query.isError ? (
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            ) : null}

            {data?.incoming.map((swap) => (
                <Panel key={swap.id} style={{ gap: space.md }}>
                    <View style={{ gap: 4 }}>
                        <Heading size={18}>
                            {`${swap.from} minta digantikan`}
                        </Heading>
                        <Body>{swap.duty}</Body>
                        {swap.exchange ? (
                            <Body muted>
                                Gantinya, ia mengambil: {swap.exchange}
                            </Body>
                        ) : null}
                        {swap.message ? (
                            <Body muted>“{swap.message}”</Body>
                        ) : null}
                    </View>
                    {swap.warnings.map((warning) => (
                        <Notice key={warning}>{warning}</Notice>
                    ))}
                    <View style={{ flexDirection: 'row', gap: space.md }}>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Tolak"
                                variant="outline"
                                disabled={answer.isPending}
                                onPress={() =>
                                    answer.mutate({
                                        id: swap.id,
                                        decision: 'decline',
                                    })
                                }
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Terima"
                                loading={answer.isPending}
                                onPress={() =>
                                    answer.mutate({
                                        id: swap.id,
                                        decision: 'accept',
                                    })
                                }
                            />
                        </View>
                    </View>
                </Panel>
            ))}

            {data && data.duties.length === 0 ? (
                <Empty icon="calendar-clear-outline">
                    Belum ada tugas yang terbit.
                </Empty>
            ) : null}
            {data?.duties.map((duty, index) => {
                const ready = attendance.data?.duties.find(
                    (row) => row.assignmentId === duty.assignmentId,
                );
                const details = [
                    ['Tempat', duty.venue],
                    ['Jadwal latihan', duty.rehearsalNotes],
                    ['Daftar lagu', duty.songs],
                    ['Catatan', duty.notes],
                ].filter(([, value]) => value) as [string, string][];

                return (
                    <View key={duty.assignmentId} style={{ gap: space.lg }}>
                        {index < 2 ? (
                            <SectionTitle>
                                {index === 0
                                    ? 'Tugas berikutnya'
                                    : 'Setelah itu'}
                            </SectionTitle>
                        ) : null}
                        <DutyCard
                            dateLabel={duty.dateLabel}
                            title={duty.position}
                            detail={`${duty.team} · ${duty.event}`}
                            status={
                                duty.status !== 'assigned'
                                    ? duty.statusLabel
                                    : until(duty.date)
                            }
                            statusTone={
                                index === 0 && duty.status === 'assigned'
                                    ? 'flame'
                                    : 'muted'
                            }
                        >
                            <TimeCells
                                cells={[
                                    ...(duty.rehearsalAt
                                        ? [
                                              {
                                                  label: 'Latihan',
                                                  value: clock(
                                                      duty.rehearsalAt,
                                                  ),
                                              },
                                          ]
                                        : []),
                                    {
                                        label: 'Harus tiba',
                                        value: clock(duty.arriveBy),
                                        strong: true,
                                    },
                                    {
                                        label: 'Ibadah',
                                        value: clock(duty.startsAt),
                                    },
                                ]}
                            />
                            {details.map(([label, value]) => (
                                <View key={label} style={{ gap: 1 }}>
                                    <Body muted size={13}>
                                        {label}
                                    </Body>
                                    <Body size={15}>{value}</Body>
                                </View>
                            ))}
                            {ready?.confirmed ||
                            ready?.canConfirm ||
                            duty.canSwap ? (
                                <View style={{ gap: space.sm }}>
                                    {ready?.canConfirm ? (
                                        <Button
                                            title="Konfirmasi hadir"
                                            icon="checkmark"
                                            loading={
                                                confirm.isPending &&
                                                confirm.variables ===
                                                    duty.assignmentId
                                            }
                                            onPress={() =>
                                                confirm.mutate(
                                                    duty.assignmentId,
                                                )
                                            }
                                        />
                                    ) : null}
                                    {ready?.confirmed ? (
                                        <Body muted size={14}>
                                            Anda sudah konfirmasi akan hadir.
                                        </Body>
                                    ) : null}
                                    {duty.canSwap ? (
                                        <Button
                                            title="Request Switch Schedule"
                                            variant="outline"
                                            icon="swap-horizontal"
                                            onPress={() => setSwitching(duty)}
                                        />
                                    ) : null}
                                </View>
                            ) : null}
                        </DutyCard>
                    </View>
                );
            })}

            {data && data.teams.length > 0 ? (
                <MenuList title="Jadwal tim sebulan">
                    {data.teams.map((team) => (
                        <MenuItem
                            key={team.id}
                            icon="people-outline"
                            title={team.name}
                            onPress={() =>
                                router.push(
                                    `/jadwal-tim/${team.id}?bulan=${thisMonth()}`,
                                )
                            }
                        />
                    ))}
                </MenuList>
            ) : null}
            {data && data.teams.length > 0 ? (
                <MenuList title="Izin dan riwayat">
                    <MenuItem
                        icon="calendar-clear-outline"
                        title="Ajukan izin"
                        onPress={() => setLeaving(true)}
                    />
                    <MenuItem
                        icon="time-outline"
                        title="Riwayat"
                        value={past > 0 ? String(past) : undefined}
                        onPress={() => router.push('/riwayat-pelayanan')}
                    />
                </MenuList>
            ) : null}

            {data ? (
                <LeaveSheet
                    open={leaving}
                    data={data}
                    onClose={() => setLeaving(false)}
                    onDone={done}
                />
            ) : null}
            {data ? (
                <SwitchSheet
                    duty={switching}
                    data={data}
                    onClose={() => setSwitching(null)}
                    onDone={done}
                />
            ) : null}
        </Screen>
    );
}

function thisMonth(): string {
    const now = new Date();

    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}
