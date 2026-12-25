import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { api, ApiError } from '@/lib/api';
import type { Duty, MySchedule } from '@/lib/types';

import { Sheet } from './sheet';
import { Button, Empty, ErrorState, Field, Select } from './ui';

/**
 * Request Switch Schedule: ask a teammate who is free that day to take
 * over, or to change places with one of their own duties.
 */
export function SwitchSheet({
    duty,
    data,
    onClose,
    onDone,
}: {
    duty: Duty | null;
    data: MySchedule;
    onClose: () => void;
    onDone: (message: string) => void;
}) {
    // Keeps the last duty while the sheet slides away.
    const [last, setLast] = useState<Duty | null>(null);
    const [target, setTarget] = useState<string | null>(null);
    const [exchange, setExchange] = useState('');
    const [note, setNote] = useState('');

    if (duty && duty !== last) {
        setLast(duty);
        setTarget(null);
        setExchange('');
        setNote('');
    }

    const shown = duty ?? last;
    const team = data.teams.find((item) => item.id === shown?.teamId);
    const people = shown?.candidates ?? [];
    const theirs =
        team?.duties.filter((item) => String(item.userId) === target) ?? [];
    const send = useMutation({
        mutationFn: () =>
            api<{ message: string }>('/pelayanan/jadwal/tukar', {
                method: 'POST',
                body: {
                    assignment_id: shown!.assignmentId,
                    target_user_id: Number(target),
                    target_assignment_id: exchange ? Number(exchange) : null,
                    message: note,
                },
            }),
        onSuccess: (result) => onDone(result.message),
    });
    const error = send.error instanceof ApiError ? send.error : null;

    return (
        <Sheet
            open={!!duty}
            onClose={() => {
                send.reset();
                onClose();
            }}
            title="Request Switch Schedule"
            detail={
                shown ? `${shown.position} · ${shown.dateLabel}` : undefined
            }
            footer={
                people.length > 0 ? (
                    <Button
                        title="Kirim"
                        disabled={!target}
                        loading={send.isPending}
                        onPress={() => send.mutate()}
                    />
                ) : undefined
            }
        >
            {people.length === 0 ? (
                <Empty icon="people-outline">
                    Tidak ada rekan yang kosong di hari itu. Hubungi Ketua tim.
                </Empty>
            ) : (
                <>
                    <Select
                        label="Rekan pengganti"
                        placeholder="Pilih rekan yang kosong"
                        options={people.map((person) => ({
                            value: String(person.userId),
                            label: person.name,
                        }))}
                        value={target}
                        onChange={(value) => {
                            setTarget(value);
                            setExchange('');
                        }}
                        error={error?.field('target_user_id')}
                    />
                    {theirs.length > 0 ? (
                        <Select
                            label="Ambil tugasnya sebagai ganti"
                            options={[
                                { value: '', label: 'Tidak, cukup digantikan' },
                                ...theirs.map((item) => ({
                                    value: String(item.assignmentId),
                                    label: item.label,
                                })),
                            ]}
                            value={exchange}
                            onChange={setExchange}
                            error={error?.field('target_assignment_id')}
                        />
                    ) : null}
                    <Field
                        label="Pesan"
                        placeholder="Opsional"
                        value={note}
                        onChangeText={setNote}
                    />
                    {error &&
                    !error.field('target_user_id') &&
                    !error.field('target_assignment_id') ? (
                        <ErrorState error={error} />
                    ) : null}
                </>
            )}
        </Sheet>
    );
}
