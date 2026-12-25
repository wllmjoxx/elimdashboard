import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { api, ApiError } from '@/lib/api';
import type { MySchedule } from '@/lib/types';
import { space } from '@/theme';

import { Calendar, dayKey, longDate, shortDate } from './date-picker';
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
    const services = team?.services ?? [];
    const missed = services.filter(
        (service) =>
            from && service.date >= from && service.date <= (to ?? from),
    );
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
                    onChange={setTeamId}
                />
            ) : null}
            <Calendar
                range
                from={from}
                to={to}
                min={dayKey(new Date())}
                marks={services.map((service) => service.date)}
                onChange={(first, last) => {
                    setFrom(first);
                    setTo(last);
                }}
            />
            {from ? (
                missed.length > 0 ? (
                    <Notice>
                        {`Ibadah yang dilewatkan: ${missed.map((service) => service.label).join(', ')}.`}
                    </Notice>
                ) : (
                    <Body muted size={14}>
                        Tidak ada ibadah tim di tanggal itu.
                    </Body>
                )
            ) : services.length > 0 ? (
                <Body muted size={14}>
                    Titik oranye menandai hari ibadah tim.
                </Body>
            ) : null}
            <Field
                label="Alasan"
                placeholder="Contoh: keluar kota"
                value={reason}
                onChangeText={setReason}
                multiline
                error={error?.field('reason')}
            />
            {team ? (
                <Body muted size={13}>
                    {`Izin bulan depan paling lambat ${shortDate(team.leaveDeadline)}. Setelah itu tercatat terlambat.`}
                </Body>
            ) : null}
            {error && !error.field('reason') ? (
                <ErrorState error={error} />
            ) : null}
            <View style={{ height: space.xs }} />
        </Sheet>
    );
}
