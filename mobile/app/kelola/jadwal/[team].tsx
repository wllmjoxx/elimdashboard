import { Ionicons } from '@expo/vector-icons';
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
    MenuItem,
    MenuList,
    MonthBar,
    MultiChips,
    Notice,
    Panel,
    Pill,
    Screen,
    Select,
    tap,
} from '@/components/ui';
import { DateField, TimeField } from '@/components/date-picker';
import { API_URL, ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { shareServerImage } from '@/lib/share-image';
import { radius, sf, space, usePalette } from '@/theme';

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
    venue?: string | null;
    rehearsalNotes?: string | null;
    songs?: string | null;
    needs: Need[];
};
type Preview = {
    token: string;
    errors: number;
    warnings: number;
    rows: {
        line: number;
        code: string;
        event: string | null;
        position: string | null;
        needed?: number | null;
        people: {
            email: string;
            name: string | null;
            status: 'ok' | 'warning' | 'error';
        }[];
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
            submitPublishes?: boolean;
            approve: boolean;
            reject: boolean;
        };
        events: Event[];
        weeks?: { key: string; label: string; sunday: string }[];
        people?: {
            userId: number;
            name: string | null;
            weeks: Record<string, number>;
            total: number;
            topPositions: { position: string; count: number }[];
        }[];
    };
    members: { userId: number; name: string; level: string; email?: string }[];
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
    venue: string;
    rehearsal_notes: string;
    songs: string;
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
    const [sharing, setSharing] = useState(false);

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

    // Names changed in the preview are checked again on the server, with
    // the same rules as the Excel file.
    const editRow = (line: number, emails: string[]) => {
        if (!preview) return;
        void run(withMonth('/unggah/periksa'), 'POST', {
            rows: preview.rows.map((row) => ({
                line: row.line,
                code: row.code,
                emails:
                    row.line === line
                        ? emails
                        : row.people.map((person) => person.email),
            })),
        });
    };

    if (roster.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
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

            <MonthBar
                label={r.label}
                onPrevious={() => setMonth(r.previous)}
                onNext={() => setMonth(r.next)}
            />

            <MenuList
                title="Status"
                footer={
                    r.rejectionNote ? `Catatan: ${r.rejectionNote}` : undefined
                }
            >
                <MenuItem
                    icon={
                        r.status === 'published'
                            ? 'checkmark-circle'
                            : r.status === 'rejected'
                              ? 'alert-circle'
                              : 'document-text'
                    }
                    tone={
                        r.status === 'published'
                            ? 'success'
                            : r.status === 'rejected'
                              ? 'flame'
                              : 'gold'
                    }
                    title="Jadwal bulan ini"
                    value={r.statusLabel}
                />
                {r.events.length > 0 ? (
                    <MenuItem
                        icon="share-outline"
                        tone="iris"
                        title="Bagikan jadwal"
                        detail="Gambar JPG untuk grup, desainnya ganti tiap bulan"
                        value={sharing ? 'Membuat…' : undefined}
                        onPress={async () => {
                            setSharing(true);
                            try {
                                await shareServerImage(
                                    `/kelola${withMonth('/gambar')}`,
                                    `jadwal-${team}-${m}.jpg`,
                                    `Jadwal ${data.team.name} ${r.label}`,
                                );
                            } catch (e) {
                                setFailure(errorText(e));
                            } finally {
                                setSharing(false);
                            }
                        }}
                    />
                ) : null}
                {!rejecting && r.can.submit ? (
                    <MenuItem
                        icon={
                            r.can.submitPublishes
                                ? 'checkmark-circle'
                                : 'paper-plane'
                        }
                        tone={r.can.submitPublishes ? 'success' : 'sky'}
                        title={
                            r.can.submitPublishes
                                ? 'Setujui & terbitkan'
                                : 'Kirim untuk disetujui'
                        }
                        value={busy ? 'Mengirim…' : undefined}
                        onPress={() => void run(withMonth('/kirim'), 'POST')}
                    />
                ) : null}
                {!rejecting && r.can.approve ? (
                    <MenuItem
                        icon="checkmark"
                        tone="success"
                        title="Setujui"
                        onPress={() => void run(withMonth('/setujui'), 'POST')}
                    />
                ) : null}
                {!rejecting && r.can.reject ? (
                    <MenuItem
                        icon="arrow-undo"
                        tone="flame"
                        title="Kembalikan"
                        onPress={() => setRejecting(true)}
                    />
                ) : null}
            </MenuList>
            {rejecting ? (
                <Panel>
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
                </Panel>
            ) : null}

            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {[...warnings, ...data.warnings].map((w) => (
                <Notice key={w}>{w}</Notice>
            ))}

            {r.can.manage ? (
                <MenuList title="Susun jadwal">
                    <MenuItem
                        icon="flash"
                        tone="flame"
                        title="Isi dari ibadah rutin"
                        detail="Buat ibadah bulan ini dari pengaturan"
                        onPress={() => void run(withMonth('/buat'), 'POST')}
                    />
                    <MenuItem
                        icon="add"
                        tone="sky"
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
                                venue: '',
                                rehearsal_notes: '',
                                songs: '',
                            })
                        }
                    />
                    <MenuItem
                        icon="document"
                        tone="success"
                        title="Impor Excel"
                        onPress={() => void importExcel()}
                    />
                    <MenuItem
                        icon="download"
                        tone="iris"
                        title="Unduh template Excel"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/pelayanan/tim/${team}/jadwal/template?bulan=${m}`,
                            )
                        }
                    />
                    <MenuItem
                        icon="settings"
                        tone="gold"
                        title="Pengaturan"
                        detail="Posisi dan ibadah rutin"
                        onPress={() =>
                            router.push(`/kelola/jadwal/pengaturan/${team}`)
                        }
                    />
                </MenuList>
            ) : null}

            {preview ? (
                <Panel tone={preview.errors ? 'flame' : 'success'}>
                    <Heading size={16}>Cek dulu sebelum disimpan</Heading>
                    <Body size={14}>
                        {preview.rows.length} baris · {preview.errors} salah ·{' '}
                        {preview.warnings} peringatan
                    </Body>
                    <Body muted size={13}>
                        Ketuk nama untuk menghapus, atau tambah petugas di tiap
                        baris.
                    </Body>
                    {preview.rows.map((row) => {
                        const emails = row.people.map((p) => p.email);
                        const room =
                            row.needed == null || emails.length < row.needed;
                        const options = (data?.members ?? [])
                            .filter(
                                (member) =>
                                    member.email &&
                                    !emails.includes(
                                        member.email.toLowerCase(),
                                    ),
                            )
                            .map((member) => ({
                                value: member.email!.toLowerCase(),
                                label: member.name,
                            }));

                        return (
                            <View
                                key={row.line}
                                style={{
                                    gap: 6,
                                    paddingVertical: space.sm,
                                    borderTopWidth: 0.5,
                                    borderTopColor: c.border,
                                }}
                            >
                                <Text
                                    style={[
                                        sf.uiBold,
                                        { fontSize: 15, color: c.text },
                                    ]}
                                >
                                    {row.event ?? row.code}
                                    {row.position ? ` · ${row.position}` : ''}
                                </Text>
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        flexWrap: 'wrap',
                                        gap: 6,
                                    }}
                                >
                                    {row.people.map((person) => (
                                        <Pressable
                                            key={person.email}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Hapus ${person.name ?? person.email}`}
                                            disabled={busy}
                                            onPress={() => {
                                                tap();
                                                editRow(
                                                    row.line,
                                                    emails.filter(
                                                        (e) =>
                                                            e !== person.email,
                                                    ),
                                                );
                                            }}
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 4,
                                                paddingVertical: 5,
                                                paddingHorizontal: 10,
                                                borderRadius: radius.pill,
                                                backgroundColor:
                                                    person.status === 'error'
                                                        ? c.crossSoft
                                                        : person.status ===
                                                            'warning'
                                                          ? c.goldSoft
                                                          : c.fill,
                                            }}
                                        >
                                            <Text
                                                style={[
                                                    sf.ui,
                                                    { fontSize: 13 },
                                                    { color: c.text },
                                                ]}
                                            >
                                                {person.name ?? person.email}
                                            </Text>
                                            <Ionicons
                                                name="close"
                                                size={13}
                                                color={c.muted}
                                            />
                                        </Pressable>
                                    ))}
                                </View>
                                {room && options.length > 0 && row.event ? (
                                    <Select
                                        label="Tambah petugas"
                                        value={null}
                                        placeholder="Pilih anggota"
                                        options={options}
                                        onChange={(email) =>
                                            editRow(row.line, [
                                                ...emails,
                                                email,
                                            ])
                                        }
                                    />
                                ) : null}
                                {[...row.errors, ...row.warnings].map(
                                    (text) => (
                                        <Body
                                            key={text}
                                            size={13}
                                            muted={!row.errors.includes(text)}
                                        >
                                            {text}
                                        </Body>
                                    ),
                                )}
                            </View>
                        );
                    })}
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
                                Perbaiki baris yang salah di atas dulu.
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

            {r.people && r.people.length > 0 && !eventForm ? (
                <Panel>
                    <Heading size={17}>Hitungan per orang</Heading>
                    <Body muted size={12}>
                        Per minggu; oranye = 2× atau lebih di minggu itu. Posisi
                        tersering dari 6 bulan terakhir.
                    </Body>
                    {r.people.map((person) => (
                        <View
                            key={person.userId}
                            style={{
                                gap: 4,
                                paddingVertical: space.sm,
                                borderTopWidth: 0.5,
                                borderTopColor: c.border,
                            }}
                        >
                            <View
                                style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                }}
                            >
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 15,
                                        color: c.text,
                                    }}
                                >
                                    {person.name}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 15,
                                        color: c.text,
                                    }}
                                >
                                    {person.total}× sebulan
                                </Text>
                            </View>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    flexWrap: 'wrap',
                                    gap: 6,
                                }}
                            >
                                {(r.weeks ?? []).map((week) => {
                                    const times = person.weeks[week.key] ?? 0;

                                    return (
                                        <Text
                                            key={week.key}
                                            style={{
                                                ...sf.ui,
                                                fontSize: 12,
                                                color:
                                                    times >= 2
                                                        ? c.flame
                                                        : times === 0
                                                          ? c.muted
                                                          : c.text,
                                            }}
                                        >
                                            {new Date(
                                                `${week.sunday}T00:00:00`,
                                            ).toLocaleDateString('id-ID', {
                                                day: 'numeric',
                                                month: 'short',
                                            })}
                                            : {times}
                                        </Text>
                                    );
                                })}
                            </View>
                            {person.topPositions.length > 0 ? (
                                <Text
                                    style={{
                                        ...sf.ui,
                                        fontSize: 12,
                                        color: c.muted,
                                    }}
                                >
                                    Sering:{' '}
                                    {person.topPositions
                                        .map(
                                            (t) => `${t.position} (${t.count})`,
                                        )
                                        .join(', ')}
                                </Text>
                            ) : null}
                        </View>
                    ))}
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
                    <DateField
                        label="Tanggal"
                        value={eventForm.date}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, date: t })
                        }
                        error={formError?.field('date')}
                    />
                    <TimeField
                        label="Jam mulai"
                        value={eventForm.starts_at}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, starts_at: t })
                        }
                        error={formError?.field('starts_at')}
                    />
                    <TimeField
                        label="Jam latihan"
                        optional
                        value={eventForm.rehearsal_at}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, rehearsal_at: t })
                        }
                        error={formError?.field('rehearsal_at')}
                    />
                    <TimeField
                        label="Harus tiba"
                        optional
                        value={eventForm.arrive_by}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, arrive_by: t })
                        }
                        error={formError?.field('arrive_by')}
                    />
                    <Field
                        label="Catatan"
                        placeholder="Opsional"
                        value={eventForm.notes}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, notes: t })
                        }
                    />
                    <Field
                        label="Tempat ibadah"
                        placeholder="Opsional"
                        value={eventForm.venue}
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, venue: t })
                        }
                    />
                    <Field
                        label="Jadwal latihan"
                        placeholder="Opsional"
                        value={eventForm.rehearsal_notes}
                        multiline
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, rehearsal_notes: t })
                        }
                    />
                    <Field
                        label="Daftar lagu"
                        placeholder="Opsional"
                        value={eventForm.songs}
                        multiline
                        onChangeText={(t) =>
                            setEventForm({ ...eventForm, songs: t })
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
                                venue: body.venue || null,
                                rehearsal_notes: body.rehearsal_notes || null,
                                songs: body.songs || null,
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
                                            ...sf.uiBold,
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
                                        ...sf.body,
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
                                                    ...sf.ui,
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
                                                    ...sf.display,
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
                                        venue: event.venue ?? '',
                                        rehearsal_notes:
                                            event.rehearsalNotes ?? '',
                                        songs: event.songs ?? '',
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
