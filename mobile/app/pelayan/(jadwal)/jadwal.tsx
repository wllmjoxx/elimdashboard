import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    Screen,
    Select,
    PageTop,
} from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { Duty, MySchedule } from '@/lib/types';
import { space, usePalette } from '@/theme';

/**
 * Own duties (with "harus tiba"), tukar jadwal and izin.
 */
export default function MyScheduleScreen() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [message, setMessage] = useState<string | null>(null);
    const [swapping, setSwapping] = useState<Duty | null>(null);
    const query = useQuery({
        queryKey: ['my-schedule'],
        queryFn: () => api<MySchedule>('/pelayanan/jadwal'),
        staleTime: 0,
    });
    const done = (text: string) => {
        setMessage(text);
        setSwapping(null);
        void queryClient.invalidateQueries({ queryKey: ['my-schedule'] });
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

    if (query.isPending) return <Loading />;
    if (!query.data)
        return (
            <Screen top>
                <PageTop title="Jadwal" subtitle="Pelayanan" close />
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const data = query.data;

    return (
        <Screen
            top
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <PageTop title="Jadwal" subtitle="Pelayanan" close />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {answer.isError ? <ErrorState error={answer.error} /> : null}

            {data.incoming.map((swap) => (
                <Panel key={swap.id} tone="flame">
                    <Label color={c.flame}>Permintaan tukar</Label>
                    <Body>
                        {swap.from} meminta Anda menggantikan: {swap.duty}
                    </Body>
                    {swap.exchange ? (
                        <Body muted>
                            Gantinya ia mengambil: {swap.exchange}
                        </Body>
                    ) : null}
                    {swap.message ? <Body muted>"{swap.message}"</Body> : null}
                    {swap.warnings.map((w) => (
                        <Notice key={w}>{w}</Notice>
                    ))}
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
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
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Tolak"
                                variant="outline"
                                onPress={() =>
                                    answer.mutate({
                                        id: swap.id,
                                        decision: 'decline',
                                    })
                                }
                            />
                        </View>
                    </View>
                </Panel>
            ))}

            <Label>Tugas mendatang</Label>
            {data.duties.length === 0 ? (
                <Empty>Belum ada tugas yang terbit.</Empty>
            ) : null}
            {data.duties.map((duty) => (
                <Panel key={duty.assignmentId}>
                    <Label color={c.gold}>{duty.dateLabel}</Label>
                    <Heading size={20}>{duty.position}</Heading>
                    <Body muted>
                        {duty.team} · {duty.event} {duty.startsAt}
                        {duty.rehearsalAt
                            ? ` · latihan ${duty.rehearsalAt}`
                            : ''}
                    </Body>
                    <Body>
                        Harus tiba {duty.arriveBy}
                        {duty.status !== 'assigned'
                            ? ` · ${duty.statusLabel}`
                            : ''}
                    </Body>
                    {(
                        [
                            ['Tempat', duty.venue],
                            ['Jadwal latihan', duty.rehearsalNotes],
                            ['Daftar lagu', duty.songs],
                            ['Catatan', duty.notes],
                        ] as const
                    ).map(([label, value]) =>
                        value ? (
                            <View key={label} style={{ gap: 2 }}>
                                <Label color={c.muted}>{label}</Label>
                                <Body>{value}</Body>
                            </View>
                        ) : null,
                    )}
                    {duty.canSwap &&
                    swapping?.assignmentId !== duty.assignmentId ? (
                        <Button
                            title="Tukar jadwal"
                            variant="outline"
                            onPress={() => setSwapping(duty)}
                        />
                    ) : null}
                    {swapping?.assignmentId === duty.assignmentId ? (
                        <SwapForm
                            duty={duty}
                            data={data}
                            onDone={done}
                            onCancel={() => setSwapping(null)}
                        />
                    ) : null}
                </Panel>
            ))}

            <LeaveForm data={data} onDone={done} />

            <Label>Riwayat</Label>
            {data.leaves.map((leave) => (
                <Body key={`l${leave.id}`} size={14}>
                    Izin {leave.range}: {leave.statusLabel}
                    {leave.isSudden
                        ? ' (mendadak)'
                        : leave.isLate
                          ? ' (terlambat)'
                          : ''}
                </Body>
            ))}
            {data.outgoing.map((swap) => (
                <Body key={`s${swap.id}`} size={14}>
                    Tukar dengan {swap.to}: {swap.statusLabel}
                </Body>
            ))}
        </Screen>
    );
}

function SwapForm({
    duty,
    data,
    onDone,
    onCancel,
}: {
    duty: Duty;
    data: MySchedule;
    onDone: (t: string) => void;
    onCancel: () => void;
}) {
    const team = data.teams.find((t) => t.id === duty.teamId);
    const [target, setTarget] = useState<string | null>(null);
    const [exchange, setExchange] = useState<string>('');
    const [note, setNote] = useState('');
    const [confirm, setConfirm] = useState(false);
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/pelayanan/jadwal/tukar', {
                method: 'POST',
                body: {
                    assignment_id: duty.assignmentId,
                    target_user_id: Number(target),
                    target_assignment_id: exchange ? Number(exchange) : null,
                    message: note,
                    confirm,
                },
            }),
        onSuccess: (res) => onDone(res.message),
    });
    const error = send.error instanceof ApiError ? send.error : null;
    const warning = error?.field('confirm');
    const theirs =
        team?.duties.filter((d) => String(d.userId) === target) ?? [];

    return (
        <View style={{ gap: space.sm }}>
            <Select
                label="Rekan pengganti"
                placeholder="Pilih rekan"
                options={(team?.members ?? []).map((m) => ({
                    value: String(m.userId),
                    label: m.name,
                }))}
                value={target}
                onChange={(v) => {
                    setTarget(v);
                    setExchange('');
                    setConfirm(false);
                }}
            />
            {theirs.length > 0 ? (
                <>
                    <Select
                        label="Ambil tugasnya (opsional)"
                        options={[
                            { value: '', label: 'Tidak' },
                            ...theirs.map((d) => ({
                                value: String(d.assignmentId),
                                label: d.label,
                            })),
                        ]}
                        value={exchange}
                        onChange={setExchange}
                    />
                </>
            ) : null}
            <Field label="Pesan" value={note} onChangeText={setNote} />
            {warning ? (
                <>
                    <Notice>{warning}</Notice>
                    {!confirm ? (
                        <Button
                            title="Ya, tetap kirim"
                            variant="outline"
                            onPress={() => setConfirm(true)}
                        />
                    ) : null}
                </>
            ) : null}
            {error && !warning ? <ErrorState error={error} /> : null}
            <Button
                title={confirm ? 'Kirim (dikonfirmasi)' : 'Kirim permintaan'}
                disabled={!target}
                loading={send.isPending}
                onPress={() => send.mutate()}
            />
            <Button title="Batal" variant="outline" onPress={onCancel} />
        </View>
    );
}

function LeaveForm({
    data,
    onDone,
}: {
    data: MySchedule;
    onDone: (t: string) => void;
}) {
    const c = usePalette();
    const [teamId, setTeamId] = useState<string | null>(
        data.teams[0] ? String(data.teams[0].id) : null,
    );
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [reason, setReason] = useState('');
    const team = data.teams.find((t) => String(t.id) === teamId);
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/pelayanan/jadwal/izin', {
                method: 'POST',
                body: {
                    team_id: Number(teamId),
                    starts_on: from,
                    ends_on: to || from,
                    reason,
                },
            }),
        onSuccess: (res) => {
            setFrom('');
            setTo('');
            setReason('');
            onDone(res.message);
        },
    });
    const error = send.error instanceof ApiError ? send.error : null;

    if (data.teams.length === 0) return null;

    return (
        <Panel>
            <Label color={c.gold}>Ajukan izin</Label>
            {team ? (
                <Body muted size={13}>
                    Untuk bulan depan, paling lambat{' '}
                    {new Date(
                        `${team.leaveDeadline}T00:00:00`,
                    ).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                    })}{' '}
                    agar tidak terlambat.
                </Body>
            ) : null}
            {data.teams.length > 1 ? (
                <Chips
                    options={data.teams.map((t) => ({
                        value: String(t.id),
                        label: t.name,
                    }))}
                    value={teamId}
                    onChange={setTeamId}
                />
            ) : null}
            <Field
                label="Dari (TTTT-BB-HH)"
                value={from}
                onChangeText={setFrom}
                placeholder="2027-01-10"
                error={error?.field('starts_on')}
            />
            <Field
                label="Sampai (kosongkan jika sehari)"
                value={to}
                onChangeText={setTo}
                placeholder="2027-01-10"
                error={error?.field('ends_on')}
            />
            <Field
                label="Alasan"
                value={reason}
                onChangeText={setReason}
                multiline
                error={error?.field('reason')}
            />
            <Button
                title="Kirim izin"
                disabled={!from || !reason.trim()}
                loading={send.isPending}
                onPress={() => send.mutate()}
            />
        </Panel>
    );
}
