import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as WebBrowser from 'expo-web-browser';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    Heading,
    Loading,
    MultiChips,
    Notice,
    Panel,
    Pill,
    Screen,
    tap,
} from '@/components/ui';
import { API_URL, ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { fonts, radius, space, usePalette } from '@/theme';

type Need = {
    positionId: number;
    position: string;
    needed: number;
    people: { userId: number; name: string }[];
};
type Event = {
    id: number;
    name: string;
    date: string;
    dateLabel: string;
    startsAt: string;
    rehearsalAt: string | null;
    arriveBy: string | null;
    notes: string | null;
    needs: Need[];
};
type Preview = {
    token: string;
    errors: number;
    warnings: number;
    rows: {
        line: number;
        code: string;
        errors: string[];
        warnings: string[];
    }[];
};

type Data = {
    team: { id: number; name: string };
    roster: {
        month: string;
        label: string;
        previous: string;
        next: string;
        status: string;
        statusLabel: string;
        rejectionNote: string | null;
        can: {
            manage: boolean;
            submit: boolean;
            approve: boolean;
            reject: boolean;
        };
        events: Event[];
    };
    members: { userId: number; name: string; level: string }[];
    warnings: string[];
};

type EventForm = {
    id: number | null;
    name: string;
    date: string;
    starts_at: string;
    rehearsal_at: string;
    arrive_by: string;
    notes: string;
};

const statusTone: Record<
    string,
    'muted' | 'sky' | 'success' | 'danger' | 'flame'
> = {
    draft: 'muted',
    submitted: 'sky',
    published: 'success',
    rejected: 'danger',
};

/** Kelola › Jadwal tim: build, send and approve one team's month. */
export default function RosterBuilder() {
    const c = usePalette();
    const { team } = useLocalSearchParams<{ team: string }>();
    const queryClient = useQueryClient();
    const [month, setMonth] = useState<string | null>(null);
    const [editing, setEditing] = useState<{
        event: number;
        position: number;
    } | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [needed, setNeeded] = useState(1);
    const [eventForm, setEventForm] = useState<EventForm | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [note, setNote] = useState('');
    const [preview, setPreview] = useState<Preview | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [warnings, setWarnings] = useState<string[]>([]);
    const [failure, setFailure] = useState<string | null>(null);
    const [formError, setFormError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    const q = month ? `?bulan=${month}` : '';
    const roster = useQuery({
        queryKey: ['kelola', 'jadwal', team, month],
        queryFn: () => kelola<Data>(`/tim/${team}/jadwal${q}`),
    });
    const data = roster.data;
    const m = data?.roster.month ?? month ?? '';
    const base = `/tim/${team}/jadwal`;
    const withMonth = (path: string) => `${base}${path}?bulan=${m}`;

    const run = async (
        path: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) => {
        setBusy(true);
        setFailure(null);
        setFormError(null);
        try {
            const saved = await kelola<
                Saved & { warnings?: string[]; preview?: Preview }
            >(path, { method, body });
            setMessage(saved.message);
            setWarnings(saved.warnings ?? []);
            if (saved.preview) setPreview(saved.preview);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jadwal', team],
            });
            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setFormError(e);
            else setFailure(errorText(e));
            return false;
        } finally {
            setBusy(false);
        }
    };

    const importExcel = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: [
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ],
            copyToCacheDirectory: true,
        });
        if (result.canceled || !result.assets[0]) return;
        const file = result.assets[0];
        const body = new FormData();
        body.append('file', {
            uri: file.uri,
            name: file.name,
            type:
                file.mimeType ??
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        } as unknown as Blob);
        setPreview(null);
        await run(withMonth('/unggah'), 'POST', body);
    };

    if (roster.isPending) return <Loading />;
    if (roster.isError || !data)
        return (
            <Screen>
                <ErrorState
                    error={roster.error}
                    onRetry={() => void roster.refetch()}
                />
            </Screen>
        );
    const r = data.roster;
    const memberOptions = data.members.map((p) => ({
        value: String(p.userId),
        label: p.name.split(' ')[0] ?? p.name,
    }));

    return (
        <Screen
            refreshing={roster.isRefetching}
            onRefresh={() => void roster.refetch()}
        >
            <Stack.Screen options={{ title: `Jadwal ${data.team.name}` }} />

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
                    onPress={() => setMonth(r.previous)}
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
                    {r.label}
                </Text>
                <Button
                    size="sm"
                    variant="outline"
                    icon="chevron-forward"
                    title=""
                    onPress={() => setMonth(r.next)}
                />
            </View>

            <Panel
                tone={
                    r.status === 'published'
                        ? 'success'
                        : r.status === 'rejected'
                          ? 'flame'
                          : 'plain'
                }
            >
                <Pill tone={statusTone[r.status] ?? 'muted'}>
                    {r.statusLabel}
                </Pill>
                {r.rejectionNote ? (
                    <Body size={14}>Catatan: {r.rejectionNote}</Body>
                ) : null}
                {rejecting ? (
                    <>
                        <Field
                            label="Apa yang perlu dibenahi?"
                            multiline
                            value={note}
                            onChangeText={setNote}
                        />
                        <Actions>
                            <Button
                                size="sm"
                                title="Kembalikan"
                                loading={busy}
                                onPress={async () => {
                                    if (
                                        await run(
                                            withMonth('/kembalikan'),
                                            'POST',
                                            { note },
                                        )
                                    ) {
                                        setRejecting(false);
                                        setNote('');
                                    }
                                }}
                            />
                            <Button
                                size="sm"
                                variant="outline"
                                title="Batal"
                                onPress={() => setRejecting(false)}
                            />
                        </Actions>
                    </>
                ) : (
                    <Actions>
                        {r.can.submit ? (
                            <Button
                                size="sm"
                                icon="paper-plane-outline"
                                title="Kirim untuk disetujui"
                                loading={busy}
                                onPress={() =>
                                    void run(withMonth('/kirim'), 'POST')
                                }
                            />
                        ) : null}
                        {r.can.approve ? (
                            <Button
                                size="sm"
                                icon="checkmark"
                                title="Setujui"
                                loading={busy}
                                onPress={() =>
                                    void run(withMonth('/setujui'), 'POST')
                                }
                            />
                        ) : null}
                        {r.can.reject ? (
                            <Button
                                size="sm"
                                variant="outline"
                                title="Kembalikan"
                                onPress={() => setRejecting(true)}
                            />
                        ) : null}
                    </Actions>
                )}
            </Panel>

            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {[...warnings, ...data.warnings].map((w) => (
                <Notice key={w}>{w}</Notice>
            ))}

            {r.can.manage ? (
                <Actions>
                    <Button
                        size="sm"
                        icon="flash-outline"
                        title="Isi dari ibadah rutin"
                        loading={busy}
                        onPress={() => void run(withMonth('/buat'), 'POST')}
                    />
                    <Button
                        size="sm"
                        variant="outline"
                        icon="add"
                        title="Tambah ibadah"
                        onPress={() =>
                            setEventForm({
                                id: null,
                                name: '',
                                date: `${m}-01`,
                                starts_at: '',
                                rehearsal_at: '',
                                arrive_by: '',
                                notes: '',
                            })
                        }
                    />
                    <Button
                        size="sm"
                        variant="outline"
                        icon="document-outline"
                        title="Import Excel"
                        onPress={() => void importExcel()}
                    />
                    <Button
                        size="sm"
                        variant="outline"
                        icon="download-outline"
                        title="Template"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/pelayanan/tim/${team}/jadwal/template?bulan=${m}`,
                            )
                        }
                    />
                    <Button
                        size="sm"
                        variant="outline"
                        icon="settings-outline"
                        title="Pengaturan"
                        onPress={() =>
                            router.push(`/kelola/jadwal/pengaturan/${team}`)
                        }
                    />
                </Actions>
            ) : null}

            {preview ? (
                <Panel tone={preview.errors ? 'flame' : 'success'}>
                    <Heading size={16}>Cek dulu sebelum disimpan</Heading>
                    <Body size={14}>
                        {preview.rows.length} baris · {preview.errors} salah ·{' '}
                        {preview.warnings} peringatan
                    </Body>
                    {preview.rows
                        .filter(
                            (row) => row.errors.length || row.warnings.length,
                        )
                        .slice(0, 8)
                        .map((row) => (
                            <Body key={row.line} muted size={13}>
                                Baris {row.line}:{' '}
                                {[...row.errors, ...row.warnings].join(' ')}
                            </Body>
                        ))}
                    <Actions>
                        {preview.token ? (
                            <Button
                                size="sm"
                                title="Simpan jadwal"
                                loading={busy}
                                onPress={async () => {
                                    if (
                                        await run(
                                            withMonth('/unggah/simpan'),
                                            'POST',
                                            { token: preview.token },
                                        )
                                    )
                                        setPreview(null);
                                }}
                            />
                        ) : (
                            <Body size={13}>
                                Benahi dulu di Excel, lalu unggah lagi.
                            </Body>
                        )}
                        <Button
                            size="sm"
                            variant="outline"
                            title="Tutup"
                            onPress={() => setPreview(null)}
                        />
                    </Actions>
                </Panel>
            ) : null}

            {eventForm ? (
                <Panel tone="sky">
                    <Heading size={16}>
                        {eventForm.id ? 'Ubah ibadah' : 'Ibadah baru'}
                    </Heading>
                    <Field
                        label="Nama"
                        value={eventForm.name}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, name: t })
                        }
                        error={formError?.field('name')}
                    />
                    <Field
                        label="Tanggal (TTTT-BB-HH)"
                        value={eventForm.date}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, date: t })
                        }
                        keyboardType="numbers-and-punctuation"
                        error={formError?.field('date')}
                    />
                    <Field
                        label="Jam mulai (JJ:MM)"
                        value={eventForm.starts_at}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, starts_at: t })
                        }
                        keyboardType="numbers-and-punctuation"
                        error={formError?.field('starts_at')}
                    />
                    <Field
                        label="Jam latihan (opsional)"
                        value={eventForm.rehearsal_at}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, rehearsal_at: t })
                        }
                        keyboardType="numbers-and-punctuation"
                        error={formError?.field('rehearsal_at')}
                    />
                    <Field
                        label="Harus tiba (opsional)"
                        value={eventForm.arrive_by}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, arrive_by: t })
                        }
                        keyboardType="numbers-and-punctuation"
                        error={formError?.field('arrive_by')}
                    />
                    <Field
                        label="Catatan (opsional)"
                        value={eventForm.notes}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, notes: t })
                        }
                    />
                    <Button
                        title="Simpan"
                        loading={busy}
                        onPress={async () => {
                            const { id, ...body } = eventForm;
                            const payload = {
                                ...body,
                                rehearsal_at: body.rehearsal_at || null,
                                arrive_by: body.arrive_by || null,
                                notes: body.notes || null,
                            };
                            if (
                                await run(
                                    id
                                        ? withMonth(`/ibadah/${id}`)
                                        : withMonth('/ibadah'),
                                    id ? 'PUT' : 'POST',
                                    payload,
                                )
                            )
                                setEventForm(null);
                        }}
                    />
                    <Button
                        title="Batal"
                        variant="outline"
                        onPress={() => setEventForm(null)}
                    />
                </Panel>
            ) : null}

            {r.events.length === 0 ? (
                <Empty>Belum ada ibadah bulan ini.</Empty>
            ) : null}

            {r.events.map((event) => (
                <Panel key={event.id}>
                    <Body muted size={13}>
                        {event.dateLabel}
                    </Body>
                    <Heading size={17}>{event.name}</Heading>
                    <Body muted size={13}>
                        Mulai {event.startsAt}
                        {event.rehearsalAt
                            ? ` · latihan ${event.rehearsalAt}`
                            : ''}
                        {event.arriveBy ? ` · tiba ${event.arriveBy}` : ''}
                    </Body>

                    {event.needs.map((need) => {
                        const open =
                            editing?.event === event.id &&
                            editing.position === need.positionId;
                        const full =
                            need.people.length >= need.needed &&
                            need.needed > 0;

                        return (
                            <View
                                key={need.positionId}
                                style={{
                                    backgroundColor: c.fill,
                                    borderRadius: radius.field,
                                    padding: space.md,
                                    gap: space.sm,
                                }}
                            >
                                <Pressable
                                    disabled={!r.can.manage}
                                    onPress={() => {
                                        tap();
                                        setEditing(
                                            open
                                                ? null
                                                : {
                                                      event: event.id,
                                                      position: need.positionId,
                                                  },
                                        );
                                        setPicked(
                                            need.people.map((p) =>
                                                String(p.userId),
                                            ),
                                        );
                                        setNeeded(need.needed);
                                    }}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: space.sm,
                                    }}
                                >
                                    <Text
                                        style={{
                                            flex: 1,
                                            fontFamily: fonts.uiBold,
                                            fontSize: 14,
                                            color: c.text,
                                        }}
                                    >
                                        {need.position}
                                    </Text>
                                    <Pill
                                        tone={
                                            full
                                                ? 'success'
                                                : need.people.length
                                                  ? 'flame'
                                                  : 'muted'
                                        }
                                    >
                                        {need.people.length}/{need.needed}
                                    </Pill>
                                </Pressable>
                                <Text
                                    style={{
                                        fontFamily: fonts.body,
                                        fontSize: 14,
                                        color: need.people.length
                                            ? c.text
                                            : c.muted,
                                    }}
                                >
                                    {need.people
                                        .map((p) => p.name)
                                        .join(', ') || 'Belum ada petugas'}
                                </Text>

                                {open ? (
                                    <>
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: space.sm,
                                            }}
                                        >
                                            <Text
                                                style={{
                                                    fontFamily: fonts.ui,
                                                    fontSize: 13,
                                                    color: c.muted,
                                                    flex: 1,
                                                }}
                                            >
                                                Butuh berapa orang?
                                            </Text>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                title="−"
                                                onPress={() =>
                                                    setNeeded((n) =>
                                                        Math.max(0, n - 1),
                                                    )
                                                }
                                            />
                                            <Text
                                                style={{
                                                    fontFamily: fonts.display,
                                                    fontSize: 16,
                                                    color: c.text,
                                                    minWidth: 24,
                                                    textAlign: 'center',
                                                }}
                                            >
                                                {needed}
                                            </Text>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                title="+"
                                                onPress={() =>
                                                    setNeeded((n) =>
                                                        Math.min(50, n + 1),
                                                    )
                                                }
                                            />
                                        </View>
                                        <MultiChips
                                            options={memberOptions}
                                            value={picked}
                                            onChange={setPicked}
                                        />
                                        <Actions>
                                            <Button
                                                size="sm"
                                                title="Simpan"
                                                loading={busy}
                                                onPress={async () => {
                                                    const okNeed =
                                                        needed ===
                                                            need.needed ||
                                                        (await run(
                                                            withMonth(
                                                                `/ibadah/${event.id}/kebutuhan`,
                                                            ),
                                                            'PUT',
                                                            {
                                                                position_id:
                                                                    need.positionId,
                                                                needed,
                                                            },
                                                        ));
                                                    if (
                                                        okNeed &&
                                                        (await run(
                                                            withMonth(
                                                                `/ibadah/${event.id}/petugas`,
                                                            ),
                                                            'PUT',
                                                            {
                                                                position_id:
                                                                    need.positionId,
                                                                user_ids:
                                                                    picked.map(
                                                                        Number,
                                                                    ),
                                                            },
                                                        ))
                                                    )
                                                        setEditing(null);
                                                }}
                                            />
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                title="Batal"
                                                onPress={() => setEditing(null)}
                                            />
                                        </Actions>
                                    </>
                                ) : null}
                            </View>
                        );
                    })}

                    {r.can.manage ? (
                        <Actions>
                            <Button
                                size="sm"
                                variant="outline"
                                title="Ubah"
                                onPress={() =>
                                    setEventForm({
                                        id: event.id,
                                        name: event.name,
                                        date: event.date,
                                        starts_at: event.startsAt,
                                        rehearsal_at: event.rehearsalAt ?? '',
                                        arrive_by: event.arriveBy ?? '',
                                        notes: event.notes ?? '',
                                    })
                                }
                            />
                            <Button
                                size="sm"
                                variant="danger"
                                icon="trash-outline"
                                title="Hapus"
                                onPress={() =>
                                    confirm(
                                        'Hapus ibadah?',
                                        `${event.name}, ${event.dateLabel}`,
                                        'Hapus',
                                        () =>
                                            void run(
                                                withMonth(
                                                    `/ibadah/${event.id}`,
                                                ),
                                                'DELETE',
                                            ),
                                    )
                                }
                            />
                        </Actions>
                    ) : null}
                </Panel>
            ))}
        </Screen>
    );
}
