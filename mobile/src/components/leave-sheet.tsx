import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { api, ApiError } from '@/lib/api';
import type { MySchedule } from '@/lib/types';
import { space } from '@/theme';

import {
    Calendar,
    dayKey,
    longDate,
    monthName,
    shortDate,
} from './date-picker';
import { Sheet } from './sheet';
import { Body, Button, ErrorState, Field, Notice, Select } from './ui';

/** Ask izin: pick the month, tap the first and last day, give a reason. */
export function LeaveSheet({
    open,
    data,
    onClose,
    onDone,
}: {
    open: boolean;
    data: MySchedule;
    onClose: () => void;
    onDone: (message: string) => void;
}) {
    const [teamId, setTeamId] = useState<string>(
        String(data.teams[0]?.id ?? ''),
    );
    const [from, setFrom] = useState<string | null>(null);
    const [to, setTo] = useState<string | null>(null);
    const [reason, setReason] = useState('');
    const team = data.teams.find((item) => String(item.id) === teamId);
    const published = team?.publishedMonths ?? [];
    const duties = team?.myDuties ?? [];
    const out = (day: string) => published.includes(day.slice(0, 7));
    // A month that is not out yet takes any day, one that is only own duties.
    const allowed = (day: string) =>
        !out(day) || duties.some((duty) => duty.date === day);
    const missed = duties.filter(
        (duty) => from && duty.date >= from && duty.date <= (to ?? from),
    );
    const month = from && !out(from) ? from.slice(0, 7) : null;
    const deadline = month ? team?.leaveDeadlines?.[month] : null;
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/pelayanan/jadwal/izin', {
                method: 'POST',
                body: {
                    team_id: Number(teamId),
                    starts_on: from,
                    ends_on: to ?? from,
                    reason,
                },
            }),
        onSuccess: (result) => {
            setFrom(null);
            setTo(null);
            setReason('');
            onDone(result.message);
        },
    });
    const error = send.error instanceof ApiError ? send.error : null;
    const range = from
        ? to && to !== from
            ? `${shortDate(from)} – ${shortDate(to)}`
            : longDate(from)
        : 'Ketuk tanggal mulai, lalu tanggal selesai';

    return (
        <Sheet
            open={open}
            onClose={onClose}
            title="Ajukan izin"
            detail={range}
            footer={
                <Button
                    title="Kirim izin"
                    disabled={!from || !reason.trim()}
                    loading={send.isPending}
                    onPress={() => send.mutate()}
                />
            }
        >
            {data.teams.length > 1 ? (
                <Select
                    label="Tim"
                    value={teamId}
                    options={data.teams.map((item) => ({
                        value: String(item.id),
                        label: item.name,
                    }))}
                    onChange={(id) => {
                        setTeamId(id);
                        setFrom(null);
                        setTo(null);
                    }}
                />
            ) : null}
            <Calendar
                range
                from={from}
                to={to}
                min={dayKey(new Date())}
                marks={duties.map((duty) => duty.date)}
                allowed={allowed}
                onChange={(first, last) => {
                    setFrom(first);
                    setTo(last);
                }}
            />
            {missed.length > 0 ? (
                <Notice>
                    {`Tugas yang dilewatkan: ${missed.map((duty) => duty.label).join('; ')}`}
                </Notice>
            ) : null}
            <Field
                label="Alasan"
                placeholder="Contoh: keluar kota"
                value={reason}
                onChangeText={setReason}
                multiline
                error={error?.field('reason')}
            />
            {deadline ? (
                <Body muted size={13}>
                    {`Izin ${monthName(from!)} paling lambat ${shortDate(deadline)}`}
                </Body>
            ) : null}
            {error && !error.field('reason') ? (
                <ErrorState error={error} />
            ) : null}
            <View style={{ height: space.xs }} />
        </Sheet>
    );
}
