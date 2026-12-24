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
    Notice,
    Panel,
    Pill,
    Screen,
    SectionTitle,
    Stat,
    Toggle,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { errorText, kelola, type Saved } from '@/lib/kelola';
import { fonts, radius, space, usePalette } from '@/theme';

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

/** Kelola › Absensi tim: who came, corrections and reminder times. */
export default function TeamAttendance() {
    const c = usePalette();
    const { team } = useLocalSearchParams<{ team: string }>();
    const queryClient = useQueryClient();
    const [month, setMonth] = useState<string | null>(null);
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

    if (query.isPending) return <Loading />;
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

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: `Absensi ${d.team.name}` }} />
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                }}
            >
                <Button
                    size="sm"
                    variant="outline"
                    icon="chevron-back"
                    title=""
                    onPress={() => setMonth(d.previous)}
                />
                <Text
                    style={{
                        flex: 1,
                        textAlign: 'center',
                        fontFamily: fonts.display,
                        fontSize: 18,
                        color: c.text,
                    }}
                >
                    {d.label}
                </Text>
                <Button
                    size="sm"
                    variant="outline"
                    icon="chevron-forward"
                    title=""
                    onPress={() => setMonth(d.next)}
                />
            </View>

            <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Stat value={d.summary.present} label="Hadir" tone="success" />
                <Stat value={d.summary.late} label="Telat" tone="flame" />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Stat value={d.summary.absent} label="Absen" tone="iris" />
                <Stat value={d.summary.excused} label="Izin" tone="sky" />
            </View>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}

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
                <Empty>Belum ada tugas bulan ini.</Empty>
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
                                        fontFamily: fonts.uiBold,
                                        fontSize: 14,
                                        color: c.text,
                                    }}
                                >
                                    {row.name ?? '–'}
                                </Text>
                                <Text
                                    style={{
                                        fontFamily: fonts.body,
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
                <Field
                    label="Jam kirim (JJ:MM)"
                    keyboardType="numbers-and-punctuation"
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
