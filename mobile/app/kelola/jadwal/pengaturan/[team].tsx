import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import {
    Button,
    ErrorState,
    Field,
    Loading,
    Notice,
    Panel,
    Screen,
    Select,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { errorText, kelola, type Saved } from '@/lib/kelola';

type When = 'first' | 'first_week' | 'previous';

type Data = {
    settings: {
        publish_when?: When;
        publish_day: number;
        leave_deadline_days: number;
        sudden_leave_hours: number;
        arrive_minutes_before_service: number;
        arrive_minutes_before_rehearsal: number;
    };
};

/** When the schedule comes out and how early people arrive. */
export default function RosterSettings() {
    const { team } = useLocalSearchParams<{ team: string }>();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'jadwal-pengaturan', team],
        queryFn: () => kelola<Data>(`/tim/${team}/jadwal`),
    });
    const [when, setWhen] = useState<When>('previous');
    const [numbers, setNumbers] = useState<Record<string, string>>({});
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const s = query.data?.settings;
        if (!s) return;
        setWhen(s.publish_when ?? 'previous');
        setNumbers({
            publish_day: String(s.publish_day),
            leave_deadline_days: String(s.leave_deadline_days),
            sudden_leave_hours: String(s.sudden_leave_hours),
            arrive_minutes_before_service: String(
                s.arrive_minutes_before_service,
            ),
            arrive_minutes_before_rehearsal: String(
                s.arrive_minutes_before_rehearsal,
            ),
        });
    }, [query.data]);

    const run = async (path: string, method: 'PUT', body?: unknown) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const saved = await kelola<Saved>(path, { method, body });
            setMessage(saved.message);
            await queryClient.invalidateQueries({ queryKey: ['kelola'] });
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

    const num = (key: string, label: string, hint?: string) => (
        <Field
            label={label}
            hint={hint}
            keyboardType="number-pad"
            value={numbers[key] ?? ''}
            onChangeText={(t) => setNumbers((n) => ({ ...n, [key]: t }))}
            error={error?.field(key)}
        />
    );

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Aturan jadwal' }} />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}

            <Panel>
                <Select<When>
                    label="Jadwal terbit"
                    options={[
                        { value: 'first', label: 'Tanggal 1' },
                        {
                            value: 'first_week',
                            label: 'Minggu pertama (tanggal 1–7)',
                        },
                        { value: 'previous', label: 'Bulan sebelumnya' },
                    ]}
                    value={when}
                    onChange={setWhen}
                />
                {when === 'previous'
                    ? num(
                          'publish_day',
                          'Tanggal terbit',
                          'Di bulan sebelumnya.',
                      )
                    : null}
                {num(
                    'leave_deadline_days',
                    when === 'previous'
                        ? 'Batas izin (hari sebelum terbit)'
                        : 'Batas izin (hari sebelum akhir bulan)',
                )}
                {num('sudden_leave_hours', 'Izin mendadak (jam sebelum tugas)')}
                {num(
                    'arrive_minutes_before_service',
                    'Tiba sebelum ibadah (menit)',
                )}
                {num(
                    'arrive_minutes_before_rehearsal',
                    'Tiba sebelum latihan (menit)',
                )}
            </Panel>
            <Button
                title="Simpan"
                loading={busy}
                onPress={() =>
                    void run(`/tim/${team}/jadwal/pengaturan`, 'PUT', {
                        publish_when: when,
                        ...Object.fromEntries(
                            Object.entries(numbers).map(([k, v]) => [
                                k,
                                Number(v),
                            ]),
                        ),
                    })
                }
            />
        </Screen>
    );
}
