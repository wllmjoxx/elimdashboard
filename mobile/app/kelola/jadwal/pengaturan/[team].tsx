import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { View } from 'react-native';
import {
    Button,
    ErrorState,
    Field,
    Heading,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Screen,
    SectionTitle,
    Select,
    TrashButton,
} from '@/components/ui';
import { TimeField } from '@/components/date-picker';
import { space } from '@/theme';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Service = { name: string; weekday: number; time: string };
type Position = {
    id: number;
    name: string;
    defaultSlots: number;
    sort: number;
};
type Data = {
    team: { name: string };
    positions: Position[];
    settings: {
        publish_day: number;
        leave_deadline_days: number;
        sudden_leave_hours: number;
        arrive_minutes_before_service: number;
        arrive_minutes_before_rehearsal: number;
        services: Service[];
    };
};

const days = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
].map((label, value) => ({ value: String(value), label }));

/** Positions of the team and the routine services a month is filled from. */
export default function RosterSettings() {
    const { team } = useLocalSearchParams<{ team: string }>();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'jadwal-pengaturan', team],
        queryFn: () => kelola<Data>(`/tim/${team}/jadwal`),
    });
    const [numbers, setNumbers] = useState<Record<string, string>>({});
    const [services, setServices] = useState<Service[]>([]);
    const [newPosition, setNewPosition] = useState({
        name: '',
        default_slots: '1',
    });
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const s = query.data?.settings;
        if (!s) return;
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
        setServices(s.services);
    }, [query.data]);

    const run = async (
        path: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) => {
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
            <Stack.Screen options={{ title: 'Pengaturan jadwal' }} />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}

            <MenuList title="Posisi" inset={space.lg}>
                {query.data.positions.map((p) => (
                    <MenuItem
                        key={p.id}
                        title={p.name}
                        value={`${p.defaultSlots} orang`}
                        accessory={
                            <TrashButton
                                label={`Hapus ${p.name}`}
                                onPress={() =>
                                    confirm(
                                        'Hapus posisi?',
                                        p.name,
                                        'Hapus',
                                        () =>
                                            void run(
                                                `/tim/${team}/jadwal/posisi/${p.id}`,
                                                'DELETE',
                                            ),
                                    )
                                }
                            />
                        }
                    />
                ))}
            </MenuList>
            <Panel>
                <Heading size={19}>Posisi baru</Heading>
                <Field
                    label="Nama posisi"
                    placeholder="mis. Keyboard"
                    value={newPosition.name}
                    onChangeText={(t) =>
                        setNewPosition((v) => ({ ...v, name: t }))
                    }
                    error={error?.field('name')}
                />
                <Field
                    label="Butuh berapa orang"
                    keyboardType="number-pad"
                    value={newPosition.default_slots}
                    onChangeText={(t) =>
                        setNewPosition((v) => ({ ...v, default_slots: t }))
                    }
                    error={error?.field('default_slots')}
                />
                <Button
                    icon="add"
                    title="Tambah posisi"
                    loading={busy}
                    onPress={async () => {
                        if (
                            await run(`/tim/${team}/jadwal/posisi`, 'POST', {
                                name: newPosition.name,
                                default_slots: Number(
                                    newPosition.default_slots,
                                ),
                            })
                        )
                            setNewPosition({ name: '', default_slots: '1' });
                    }}
                />
            </Panel>

            <SectionTitle>Ibadah rutin</SectionTitle>
            {services.map((s, i) => (
                <Panel key={i}>
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <Heading size={17}>{s.name || 'Ibadah rutin'}</Heading>
                        <TrashButton
                            label="Hapus ibadah rutin"
                            onPress={() =>
                                setServices((list) =>
                                    list.filter((_, j) => j !== i),
                                )
                            }
                        />
                    </View>
                    <Field
                        label="Nama"
                        value={s.name}
                        onChangeText={(t) =>
                            setServices((list) =>
                                list.map((x, j) =>
                                    j === i ? { ...x, name: t } : x,
                                ),
                            )
                        }
                    />
                    <Select
                        label="Hari"
                        value={String(s.weekday)}
                        options={days}
                        onChange={(v) =>
                            setServices((list) =>
                                list.map((x, j) =>
                                    j === i ? { ...x, weekday: Number(v) } : x,
                                ),
                            )
                        }
                    />
                    <TimeField
                        label="Jam"
                        value={s.time}
                        onChangeText={(t) =>
                            setServices((list) =>
                                list.map((x, j) =>
                                    j === i ? { ...x, time: t } : x,
                                ),
                            )
                        }
                    />
                </Panel>
            ))}
            <Button
                size="sm"
                variant="outline"
                icon="add"
                title="Tambah ibadah rutin"
                onPress={() =>
                    setServices((list) => [
                        ...list,
                        { name: 'Ibadah Raya', weekday: 0, time: '08:00' },
                    ])
                }
            />

            <SectionTitle>Aturan</SectionTitle>
            <Panel>
                {num(
                    'publish_day',
                    'Jadwal terbit tiap tanggal',
                    'Untuk bulan berikutnya.',
                )}
                {num(
                    'leave_deadline_days',
                    'Izin paling lambat (hari sebelum terbit)',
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
            {error?.field('services.0.time') ||
            error?.field('services.0.name') ? (
                <Notice tone="error">
                    Cek lagi nama dan jam ibadah rutin.
                </Notice>
            ) : null}
            <Button
                title="Simpan pengaturan"
                loading={busy}
                onPress={() =>
                    void run(`/tim/${team}/jadwal/pengaturan`, 'PUT', {
                        ...Object.fromEntries(
                            Object.entries(numbers).map(([k, v]) => [
                                k,
                                Number(v),
                            ]),
                        ),
                        services,
                    })
                }
            />
        </Screen>
    );
}
