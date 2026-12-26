import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    Heading,
    Loading,
    MonthBar,
    Notice,
    Panel,
    Pill,
    Screen,
    SectionTitle,
    Stat,
    Toggle,
} from '@/components/ui';
import { TimeField } from '@/components/date-picker';
import { ApiError } from '@/lib/api';
import { errorText, kelola, type Saved } from '@/lib/kelola';
import { radius, sf, space, usePalette } from '@/theme';

type Row = {
    assignmentId: number;
    name: string | null;
    position: string;
    status: string;
    statusLabel: string;
    checkin: {
        time: string;
        lateMinutes: number;
        method: string;
        note: string | null;
    } | null;
    request?: {
        status: 'pending' | 'approved' | 'rejected';
        arrivedAt: string;
        lateMinutes: number;
        reason: string;
    } | null;
};
type Data = {
    team: { name: string };
    month: string;
    label: string;
    previous: string;
    next: string;
    events: { id: number; label: string; arriveBy: string; rows: Row[] }[];
    summary: { present: number; late: number; absent: number; excused: number };
    reminders: { reminder_days: number; reminder_time: string };
};

const tone: Record<string, 'success' | 'flame' | 'danger' | 'sky' | 'muted'> = {
    present: 'success',
    late: 'flame',
    absent: 'danger',
    excused: 'sky',
};

/** Kelola › Kehadiran tim: who came, corrections and reminder times. */
export default function TeamAttendance() {
    const c = usePalette();
    const { team } = useLocalSearchParams<{ team: string }>();
    const queryClient = useQueryClient();
    const [month, setMonth] = useState<string | null>(null);
    const [refusing, setRefusing] = useState<number | null>(null);
    const [why, setWhy] = useState('');
    const [fixing, setFixing] = useState<Row | null>(null);
    const [present, setPresent] = useState(true);
    const [late, setLate] = useState('0');
    const [note, setNote] = useState('');
    const [days, setDays] = useState('');
    const [time, setTime] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);
    const query = useQuery({
        queryKey: ['kelola', 'absensi', team, month],
        queryFn: () =>
            kelola<Data>(
                `/tim/${team}/absensi${month ? `?bulan=${month}` : ''}`,
            ),
    });

    useEffect(() => {
        if (!query.data) return;
        setDays(String(query.data.reminders.reminder_days));
        setTime(query.data.reminders.reminder_time);
    }, [query.data]);

    const run = async (path: string, method: 'POST' | 'PUT', body: unknown) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const saved = await kelola<Saved>(path, { method, body });
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'absensi', team],
            });
            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (query.isError || !query.data)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );
    const d = query.data;
    const asked = d.events.flatMap((event) =>
        event.rows
            .filter((row) => row.request?.status === 'pending')
            .map((row) => ({
                row,
                request: row.request!,
                service: event.label,
            })),
    );
    const decide = (row: Row, decision: 'approve' | 'reject', why?: string) =>
        run(`/tim/${team}/absensi/${row.assignmentId}/tinjau`, 'POST', {
            decision,
            note: why,
        });

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: `Kehadiran ${d.team.name}` }} />
            <MonthBar
                label={d.label}
                onPrevious={() => setMonth(d.previous)}
                onNext={() => setMonth(d.next)}
            />

            <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Stat value={d.summary.present} label="Hadir" tone="success" />
                <Stat value={d.summary.late} label="Telat" tone="flame" />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Stat value={d.summary.absent} label="Absen" tone="iris" />
                <Stat value={d.summary.excused} label="Izin" tone="sky" />
            </View>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}

            {asked.length > 0 ? (
                <SectionTitle>{`Absen manual (${asked.length})`}</SectionTitle>
            ) : null}
            {asked.map(({ row, request, service }) => (
                <Panel key={row.assignmentId}>
                    <Heading size={17}>{row.name ?? '–'}</Heading>
                    <Body muted size={14}>
                        {row.position} · {service}
                    </Body>
                    <Body size={15}>
                        Tiba {request.arrivedAt.replace(':', '.')}
                        {request.lateMinutes > 0
                            ? `, telat ${request.lateMinutes} menit`
                            : ''}
                        . {request.reason}
                    </Body>
                    {refusing === row.assignmentId ? (
                        <Field
                            label="Alasan penolakan"
                            hint="Contoh: tidak hadir"
                            value={why}
                            onChangeText={setWhy}
                            error={error?.field('note')}
                        />
                    ) : null}
                    <Actions>
                        <Button
                            size="sm"
                            title="Setujui"
                            loading={busy}
                            onPress={() => void decide(row, 'approve')}
                        />
                        <Button
                            size="sm"
                            variant="danger"
                            title="Tolak"
                            disabled={
                                refusing === row.assignmentId && !why.trim()
                            }
                            onPress={async () => {
                                if (refusing !== row.assignmentId) {
                                    setWhy('');
                                    setRefusing(row.assignmentId);
                                } else if (await decide(row, 'reject', why)) {
                                    setRefusing(null);
                                }
                            }}
                        />
                    </Actions>
                </Panel>
            ))}

            {fixing ? (
                <Panel tone="sky">
                    <Heading size={16}>Koreksi · {fixing.name}</Heading>
                    <Toggle
                        label="Hadir"
                        value={present}
                        onChange={setPresent}
                    />
                    {present ? (
                        <Field
                            label="Telat (menit)"
                            keyboardType="number-pad"
                            value={late}
                            onChangeText={setLate}
                            error={error?.field('late_minutes')}
                        />
                    ) : null}
                    <Field
                        label="Alasan"
                        value={note}
                        onChangeText={setNote}
                        error={error?.field('note')}
                    />
                    <Actions>
                        <Button
                            size="sm"
                            title="Simpan"
                            loading={busy}
                            onPress={async () => {
                                if (
                                    await run(
                                        `/tim/${team}/absensi/${fixing.assignmentId}/koreksi`,
                                        'POST',
                                        {
                                            present,
                                            late_minutes: present
                                                ? Number(late)
                                                : null,
                                            note,
                                        },
                                    )
                                )
                                    setFixing(null);
                            }}
                        />
                        <Button
                            size="sm"
                            variant="outline"
                            title="Batal"
                            onPress={() => setFixing(null)}
                        />
                    </Actions>
                </Panel>
            ) : null}

            {d.events.length === 0 ? (
                <Empty icon="location-outline">Belum ada tugas bulan ini</Empty>
            ) : null}
            {d.events.map((event) => (
                <Panel key={event.id}>
                    <Heading size={16}>{event.label}</Heading>
                    <Body muted size={13}>
                        Tiba {event.arriveBy}
                    </Body>
                    {event.rows.map((row) => (
                        <View
                            key={row.assignmentId}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: space.sm,
                                backgroundColor: c.fill,
                                borderRadius: radius.field,
                                padding: space.md,
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 14,
                                        color: c.text,
                                    }}
                                >
                                    {row.name ?? '–'}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.body,
                                        fontSize: 13,
                                        color: c.muted,
                                    }}
                                >
                                    {row.position}
                                    {row.checkin
                                        ? ` · ${row.checkin.time}`
                                        : ''}
                                </Text>
                            </View>
                            <Pill tone={tone[row.status] ?? 'muted'}>
                                {row.statusLabel}
                            </Pill>
                            <Button
                                size="sm"
                                variant="outline"
                                icon="create-outline"
                                title=""
                                onPress={() => {
                                    setFixing(row);
                                    setPresent(row.status !== 'absent');
                                    setLate(
                                        String(row.checkin?.lateMinutes ?? 0),
                                    );
                                    setNote('');
                                }}
                            />
                        </View>
                    ))}
                </Panel>
            ))}

            <SectionTitle>Pengingat</SectionTitle>
            <Panel>
                <Field
                    label="Kirim pengingat (hari sebelum tugas)"
                    keyboardType="number-pad"
                    value={days}
                    onChangeText={setDays}
                    error={error?.field('reminder_days')}
                />
                <TimeField
                    label="Jam kirim"
                    value={time}
                    onChangeText={setTime}
                    error={error?.field('reminder_time')}
                />
                <Button
                    size="sm"
                    title="Simpan pengingat"
                    loading={busy}
                    onPress={() =>
                        void run(`/tim/${team}/absensi/pengingat`, 'PUT', {
                            reminder_days: Number(days),
                            reminder_time: time,
                        })
                    }
                />
            </Panel>
        </Screen>
    );
}
