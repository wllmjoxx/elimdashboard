import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { CountList } from '@/components/count-list';
import { DutyCard, PostList } from '@/components/duty-card';
import { Sheet } from '@/components/sheet';
import {
    Body,
    Button,
    Empty,
    ErrorState,
    Loading,
    MultiChips,
    Notice,
    Screen,
    Segmented,
} from '@/components/ui';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { clock, needsCheck, type RosterData, withCount } from '@/lib/roster';
import { space } from '@/theme';

/**
 * Step 4: the names from Excel, changed right here. Every change is saved
 * at once as a draft; closing the app loses nothing.
 */
export default function DraftScreen() {
    const { team, bulan } = useLocalSearchParams<{
        team: string;
        bulan?: string;
    }>();
    // Without a month the server takes this one.
    const month = bulan ? `?bulan=${bulan}` : '';
    const queryClient = useQueryClient();
    const [show, setShow] = useState<'all' | 'check' | 'empty'>('all');
    const [editing, setEditing] = useState<string | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [counting, setCounting] = useState(false);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    const key = ['kelola', 'jadwal', team, bulan];
    const query = useQuery({
        queryKey: key,
        queryFn: () => kelola<RosterData>(`/tim/${team}/jadwal${month}`),
    });
    const data = query.data;
    const draft = data?.draft;

    const send = async (
        path: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) => {
        setSaving(true);
        setFailure(null);

        try {
            await kelola<Saved>(`/tim/${team}/jadwal${path}${month}`, {
                method,
                body,
            });
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jadwal', team],
            });

            return true;
        } catch (e) {
            setFailure(errorText(e));

            return false;
        } finally {
            setSaving(false);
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
    if (!data)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!draft)
        return (
            <Screen>
                <Stack.Screen options={{ title: 'Tinjau draf' }} />
                <Empty icon="document-text-outline">
                    Tidak ada draf untuk {data.roster.label}.
                </Empty>
            </Screen>
        );

    const { roster, members } = data;
    const published = roster.status === 'published';
    const row = draft.rows.find((r) => r.code === editing);
    const toCheck = draft.rows.filter(needsCheck).length;
    const visible = (r: (typeof draft.rows)[number]) =>
        show === 'all' ||
        (show === 'check' ? needsCheck(r) : r.people.length < r.needed);
    const events = draft.events
        .map((event) => ({
            ...event,
            rows: draft.rows.filter((r) => r.eventId === event.id),
        }))
        .filter((event) => event.rows.some(visible));

    const apply = async (forward: boolean) => {
        if (await send('/draf/simpan', 'POST', { send: forward }))
            router.back();
    };
    const time = draft.savedAt
        ? new Date(draft.savedAt).toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
          })
        : '';

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: `Tinjau ${roster.label}` }} />
            <Segmented
                options={[
                    { value: 'all', label: 'Semua' },
                    {
                        value: 'check',
                        label: `Periksa${toCheck ? ` (${toCheck})` : ''}`,
                    },
                    {
                        value: 'empty',
                        label: `Kosong${draft.empty ? ` (${draft.empty})` : ''}`,
                    },
                ]}
                value={show}
                onChange={setShow}
            />
            <Body muted size={14}>
                {saving
                    ? 'Menyimpan…'
                    : `Tersimpan otomatis ${time}${draft.savedBy ? ` oleh ${draft.savedBy}` : ''}. Ketuk posisi untuk mengganti nama.`}
            </Body>
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {events.length === 0 ? (
                <Empty icon="checkmark-circle-outline">
                    {show === 'check'
                        ? 'Tidak ada yang perlu diperiksa.'
                        : 'Semua posisi sudah terisi.'}
                </Empty>
            ) : null}
            {events.map((event) => {
                const wrong = event.rows.filter(needsCheck).length;
                const missing = event.rows.reduce(
                    (sum, r) => sum + Math.max(0, r.needed - r.people.length),
                    0,
                );

                return (
                    <DutyCard
                        key={`${show}-${event.id}`}
                        folds={show === 'all'}
                        dateLabel={event.dateLabel}
                        title={event.name}
                        detail={`Mulai ${clock(event.startsAt)}`}
                        status={
                            wrong
                                ? `${wrong} perlu diperiksa`
                                : missing
                                  ? `${missing} belum diassign`
                                  : 'Lengkap'
                        }
                        statusTone={
                            wrong ? 'danger' : missing ? 'muted' : 'success'
                        }
                    >
                        <PostList
                            posts={event.rows.filter(visible).map((r) => ({
                                key: r.code,
                                position: r.position,
                                names: r.people.map((person) => person.name),
                                missing: Math.max(
                                    0,
                                    r.needed - r.people.length,
                                ),
                                notes: [
                                    ...(r.error ? [r.error] : []),
                                    ...r.people.flatMap((person) =>
                                        person.message
                                            ? [
                                                  `${person.name} (${person.message})`,
                                              ]
                                            : [],
                                    ),
                                ],
                            }))}
                            onPress={(code) => {
                                const target = draft.rows.find(
                                    (r) => r.code === code,
                                );
                                setPicked(
                                    target?.people.map((p) => p.key) ?? [],
                                );
                                setEditing(String(code));
                            }}
                        />
                    </DutyCard>
                );
            })}

            <Button
                title="Jumlah tugas per orang"
                icon="stats-chart-outline"
                variant="outline"
                onPress={() => setCounting(true)}
            />
            <Sheet
                open={counting}
                onClose={() => setCounting(false)}
                title="Jumlah tugas per orang"
                detail={roster.label}
            >
                <CountList people={draft.people} weeks={roster.weeks} />
            </Sheet>

            {draft.errors > 0 ? (
                <Notice tone="error">
                    {draft.errors} nama harus diperbaiki sebelum disimpan.
                </Notice>
            ) : draft.clashes > 0 ? (
                <Notice>
                    {draft.clashes} orang memiliki jadwal bentrok pada hari yang
                    sama.
                </Notice>
            ) : null}
            {published ? null : (
                <Button
                    title={
                        roster.can.submitPublishes
                            ? 'Setujui & terbitkan'
                            : 'Kirim untuk disetujui'
                    }
                    disabled={saving || draft.errors > 0}
                    onPress={() =>
                        draft.clashes > 0
                            ? confirm(
                                  'Jadwal masih bentrok',
                                  `${draft.clashes} orang memiliki dua tugas pada hari yang sama. Tetap kirim?`,
                                  'Kirim',
                                  () => void apply(true),
                              )
                            : void apply(true)
                    }
                />
            )}
            <Button
                title={published ? 'Simpan perubahan' : 'Simpan saja'}
                variant={published ? 'primary' : 'outline'}
                disabled={saving || draft.errors > 0}
                onPress={() => void apply(false)}
            />
            <Button
                title="Buang draf"
                variant="danger"
                disabled={saving}
                onPress={() =>
                    confirm(
                        'Buang draf?',
                        'Jadwal yang sudah tersimpan tidak berubah.',
                        'Buang',
                        () =>
                            void send('/draf', 'DELETE').then(
                                (ok) => ok && router.back(),
                            ),
                    )
                }
            />

            <Sheet
                open={!!row}
                onClose={() => setEditing(null)}
                title={row?.position ?? ''}
                detail={row ? `Butuh ${row.needed} orang` : undefined}
                footer={
                    <Button
                        title="Simpan"
                        loading={saving}
                        disabled={!!row && picked.length > row.needed}
                        onPress={async () => {
                            if (
                                await send('/draf', 'PUT', {
                                    rows: [{ code: editing, people: picked }],
                                })
                            )
                                setEditing(null);
                        }}
                    />
                }
            >
                <View style={{ gap: space.md }}>
                    {row && picked.length > row.needed ? (
                        <Notice tone="error">
                            Pilih paling banyak {row.needed} orang.
                        </Notice>
                    ) : null}
                    <MultiChips
                        options={[
                            // Names nobody has: only there to be taken off.
                            ...(row?.people ?? [])
                                .filter((p) => p.status === 'error')
                                .map((p) => ({
                                    value: p.key,
                                    label: `${p.name} (tidak dikenal)`,
                                })),
                            ...members.flatMap((m) =>
                                m.email
                                    ? [
                                          {
                                              value: m.email.toLowerCase(),
                                              label: withCount(m, draft.people),
                                          },
                                      ]
                                    : [],
                            ),
                        ]}
                        value={picked}
                        onChange={setPicked}
                    />
                </View>
            </Sheet>
        </Screen>
    );
}
