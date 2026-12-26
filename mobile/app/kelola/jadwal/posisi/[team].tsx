import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DateField, TimeField } from '@/components/date-picker';
import { Stepper } from '@/components/steps';
import { tap } from '@/components/tap';
import {
    Body,
    Button,
    Chips,
    ErrorState,
    Field,
    Loading,
    Notice,
    Screen,
    SectionTitle,
    Segmented,
    Select,
    TrashButton,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { postTotal, type RosterData, type Service } from '@/lib/roster';
import { sf, space, usePalette } from '@/theme';

const days = [
    'Minggu',
    'Senin',
    'Selasa',
    'Rabu',
    'Kamis',
    'Jumat',
    'Sabtu',
].map((label, value) => ({ value: String(value), label }));
const weeks = [
    'Setiap minggu',
    'Minggu ke-1',
    'Minggu ke-2',
    'Minggu ke-3',
    'Minggu ke-4',
    'Minggu terakhir',
    'Tanggal tertentu',
].map((label, value) => ({ value: String(value), label }));

/** Step 2: each service of the team, and how many people a post takes. */
export default function PostsScreen() {
    const c = usePalette();
    const { team, bulan } = useLocalSearchParams<{
        team: string;
        bulan?: string;
    }>();
    const queryClient = useQueryClient();
    const month = bulan ? `?bulan=${bulan}` : '';
    const query = useQuery({
        queryKey: ['kelola', 'jadwal', team, 'posisi'],
        queryFn: () => kelola<RosterData>(`/tim/${team}/jadwal${month}`),
        staleTime: 0,
    });
    const [services, setServices] = useState<Service[] | null>(null);
    const [tab, setTab] = useState(0);
    const [name, setName] = useState('');
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const known = useRef<Set<number> | null>(null);
    // Top to bottom; one added meanwhile comes last.
    const [order, setOrder] = useState<number[]>([]);
    const rank = (id: number) => {
        const at = order.indexOf(id);

        return at < 0 ? order.length : at;
    };
    const positions = [...(query.data?.positions ?? [])].sort(
        (a, b) => rank(a.id) - rank(b.id),
    );
    const move = (index: number, by: 1 | -1) => {
        const ids = positions.map((p) => p.id);
        const other = ids[index + by];
        if (other === undefined) return;
        ids[index + by] = ids[index]!;
        ids[index] = other;
        tap();
        setOrder(ids);
    };
    const service = services?.[tab];

    useEffect(() => {
        const data = query.data;
        if (!data) return;

        if (known.current === null) {
            known.current = new Set(data.positions.map((p) => p.id));
            setOrder(data.positions.map((p) => p.id));
            // Never filled in yet: start from each position's usual number.
            setServices(
                data.settings.services.map((s) => ({
                    ...s,
                    week: s.week ?? 0,
                    positions:
                        s.positions && !Array.isArray(s.positions)
                            ? s.positions
                            : Object.fromEntries(
                                  data.positions.map((p) => [
                                      String(p.id),
                                      p.defaultSlots,
                                  ]),
                              ),
                })),
            );

            return;
        }

        // A position added here is wanted in the service on screen.
        for (const p of data.positions) {
            if (!known.current.has(p.id)) {
                known.current.add(p.id);
                setServices(
                    (list) =>
                        list?.map((s, i) =>
                            i === tab
                                ? {
                                      ...s,
                                      positions: {
                                          ...s.positions,
                                          [String(p.id)]: 1,
                                      },
                                  }
                                : s,
                        ) ?? null,
                );
            }
        }
    }, [query.data, tab]);

    const change = (patch: Partial<Service>) =>
        setServices(
            (list) =>
                list?.map((s, i) => (i === tab ? { ...s, ...patch } : s)) ??
                null,
        );

    const run = async (
        path: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) => {
        setBusy(true);
        setFailure(null);
        setError(null);

        try {
            await kelola<Saved>(path, { method, body });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jadwal', team],
            });

            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length) {
                setError(e);
                const at = /^services\.(\d+)/.exec(
                    Object.keys(e.errors)[0] ?? '',
                );
                if (at) setTab(Number(at[1]));
            } else setFailure(errorText(e));

            return false;
        } finally {
            setBusy(false);
        }
    };

    if (query.isError)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );
    if (!services)
        return (
            <Screen>
                <Loading />
            </Screen>
        );

    // The month on screen is the one that follows the change.
    const shown = query.data?.roster.month ?? '';
    const inMonth =
        !!shown && (!service?.date || service.date.startsWith(shown));
    const [year, number] = shown.split('-').map(Number);
    const lastDay = `${shown}-${new Date(year!, number!, 0).getDate()}`;
    const label = service?.name || 'ibadah ini';
    const postError = error?.field(`services.${tab}.positions`);

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Posisi petugas' }} />
            <Chips
                options={services.map((s, i) => ({
                    value: String(i),
                    label: `${s.name || 'Ibadah baru'} (${postTotal(s)})`,
                }))}
                value={String(tab)}
                onChange={(value) => setTab(Number(value))}
            />
            <Button
                size="sm"
                variant="outline"
                icon="add"
                title="Tambah ibadah"
                onPress={() => {
                    setServices([
                        ...services,
                        {
                            name: '',
                            weekday: 0,
                            week: 0,
                            time: '08:00',
                            positions: {},
                        },
                    ]);
                    setTab(services.length);
                }}
            />
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}

            {service ? (
                <>
                    <Field
                        label="Nama ibadah"
                        placeholder="mis. Ibadah Doa Impartasi"
                        value={service.name}
                        onChangeText={(text) => change({ name: text })}
                        error={error?.field(`services.${tab}.name`)}
                    />
                    <View style={{ gap: space.sm }}>
                        <Body size={14}>Jenis ibadah</Body>
                        <Segmented
                            options={[
                                {
                                    value: 'raya' as const,
                                    label: 'Ibadah Raya',
                                },
                                { value: 'komisi' as const, label: 'Komisi' },
                            ]}
                            value={service.kind ?? 'raya'}
                            onChange={(kind) => change({ kind })}
                        />
                    </View>
                    <Select
                        label="Berapa kali"
                        value={String(service.week ?? 0)}
                        options={weeks}
                        onChange={(value) => change({ week: Number(value) })}
                    />
                    {service.week === 6 ? (
                        <DateField
                            label="Tanggal"
                            value={service.date ?? ''}
                            onChangeText={(date) => change({ date })}
                            min={inMonth ? `${shown}-01` : undefined}
                            max={inMonth ? lastDay : undefined}
                            error={error?.field(`services.${tab}.date`)}
                        />
                    ) : (
                        <Select
                            label="Hari"
                            value={String(service.weekday)}
                            options={days}
                            onChange={(value) =>
                                change({ weekday: Number(value) })
                            }
                        />
                    )}
                    <TimeField
                        label="Jam mulai"
                        value={service.time}
                        onChangeText={(time) => change({ time })}
                        error={error?.field(`services.${tab}.time`)}
                    />

                    <SectionTitle>{`Posisi di ${label}`}</SectionTitle>
                    {postError ? (
                        <Notice tone="error">{postError}</Notice>
                    ) : null}
                    {positions.length > 0 ? (
                        <View
                            style={{
                                borderRadius: 22,
                                overflow: 'hidden',
                                backgroundColor: c.card,
                            }}
                        >
                            {positions.map((p, index) => {
                                const count =
                                    service.positions?.[String(p.id)] ?? 0;

                                return (
                                    <View
                                        key={p.id}
                                        style={{
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: space.md,
                                            minHeight: 58,
                                            marginLeft: space.sm,
                                            paddingRight: space.md,
                                            borderTopWidth: index
                                                ? StyleSheet.hairlineWidth
                                                : 0,
                                            borderTopColor: c.border,
                                        }}
                                    >
                                        <View>
                                            {([-1, 1] as const).map((by) => {
                                                const can =
                                                    !!positions[index + by];

                                                return (
                                                    <Pressable
                                                        key={by}
                                                        accessibilityRole="button"
                                                        accessibilityLabel={`${by < 0 ? 'Naikkan' : 'Turunkan'} ${p.name}`}
                                                        disabled={!can}
                                                        onPress={() =>
                                                            move(index, by)
                                                        }
                                                        style={{
                                                            width: 40,
                                                            height: 29,
                                                            alignItems:
                                                                'center',
                                                            justifyContent:
                                                                'center',
                                                            opacity: can
                                                                ? 1
                                                                : 0.25,
                                                        }}
                                                    >
                                                        <Ionicons
                                                            name={
                                                                by < 0
                                                                    ? 'chevron-up'
                                                                    : 'chevron-down'
                                                            }
                                                            size={19}
                                                            color={c.muted}
                                                        />
                                                    </Pressable>
                                                );
                                            })}
                                        </View>
                                        <Text
                                            style={{
                                                flex: 1,
                                                ...(count
                                                    ? sf.uiBold
                                                    : sf.body),
                                                fontSize: 16,
                                                color: count ? c.text : c.muted,
                                            }}
                                        >
                                            {p.name}
                                        </Text>
                                        <Stepper
                                            label={p.name}
                                            value={count}
                                            onChange={(value) =>
                                                change({
                                                    positions: {
                                                        ...service.positions,
                                                        [String(p.id)]: value,
                                                    },
                                                })
                                            }
                                        />
                                        <TrashButton
                                            label={`Hapus posisi ${p.name}`}
                                            onPress={() =>
                                                confirm(
                                                    'Hapus posisi?',
                                                    `${p.name} dihapus dari semua ibadah, petugasnya ikut terhapus.`,
                                                    'Hapus',
                                                    () =>
                                                        void run(
                                                            `/tim/${team}/jadwal/posisi/${p.id}`,
                                                            'DELETE',
                                                        ),
                                                )
                                            }
                                        />
                                    </View>
                                );
                            })}
                        </View>
                    ) : null}
                    <Field
                        label="Posisi baru"
                        placeholder="mis. Kamera"
                        value={name}
                        onChangeText={setName}
                        error={error?.field('name')}
                    />
                    <Button
                        variant="outline"
                        icon="add"
                        title="Tambah posisi"
                        disabled={!name.trim() || busy}
                        onPress={async () => {
                            if (
                                await run(
                                    `/tim/${team}/jadwal/posisi`,
                                    'POST',
                                    {
                                        name: name.trim(),
                                        default_slots: 1,
                                        sort: positions.length,
                                    },
                                )
                            )
                                setName('');
                        }}
                    />
                </>
            ) : null}

            <Button
                title="Simpan posisi"
                loading={busy}
                onPress={async () => {
                    if (
                        await run(
                            `/tim/${team}/jadwal/ibadah-rutin${month}`,
                            'PUT',
                            { services, order: positions.map((p) => p.id) },
                        )
                    )
                        router.back();
                }}
            />
            {service && services.length > 1 ? (
                <Button
                    variant="danger"
                    title={`Hapus ${label}`}
                    onPress={() => {
                        setServices(services.filter((_, i) => i !== tab));
                        setTab(Math.max(0, tab - 1));
                    }}
                />
            ) : null}
        </Screen>
    );
}
