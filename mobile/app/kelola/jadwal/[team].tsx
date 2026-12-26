import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { DateField, TimeField } from '@/components/date-picker';
import { CountList } from '@/components/count-list';
import { DutyCard, PostList } from '@/components/duty-card';
import { Sheet } from '@/components/sheet';
import { Stepper, Steps } from '@/components/steps';
import {
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    Loading,
    MenuItem,
    MenuList,
    MonthBar,
    MultiChips,
    Notice,
    Screen,
    SectionTitle,
    Segmented,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import {
    clock,
    postTotal,
    withCount,
    type RosterData,
    type RosterEvent,
} from '@/lib/roster';
import { shareServerFile } from '@/lib/share-file';
import { space } from '@/theme';

type EventForm = {
    id: number | null;
    name: string;
    kind: 'raya' | 'komisi';
    date: string;
    starts_at: string;
    rehearsal_at: string;
    arrive_by: string;
    notes: string;
    venue: string;
    rehearsal_notes: string;
    songs: string;
};

const EXCEL =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const formOf = (event: RosterEvent | null, month: string): EventForm => ({
    id: event?.id ?? null,
    name: event?.name ?? '',
    kind: event?.regular ? 'raya' : 'komisi',
    date: event?.date ?? `${month}-01`,
    starts_at: event?.startsAt ?? '',
    rehearsal_at: event?.rehearsalAt ?? '',
    arrive_by: event?.arriveBy ?? '',
    notes: event?.notes ?? '',
    venue: event?.venue ?? '',
    rehearsal_notes: event?.rehearsalNotes ?? '',
    songs: event?.songs ?? '',
});

/**
 * Kelola › Jadwal tim. A month is made in five steps: people, posts per
 * service, the Excel template, reviewing the names, then approval.
 */
export default function RosterBuilder() {
    const params = useLocalSearchParams<{ team: string; bulan?: string }>();
    const team = params.team;
    const queryClient = useQueryClient();
    const [month, setMonth] = useState<string | null>(params.bulan ?? null);
    const [assigning, setAssigning] = useState<{
        event: RosterEvent;
        need: RosterEvent['needs'][number];
    } | null>(null);
    const [picked, setPicked] = useState<string[]>([]);
    const [needed, setNeeded] = useState(1);
    const [form, setForm] = useState<EventForm | null>(null);
    const [rejecting, setRejecting] = useState(false);
    const [counting, setCounting] = useState(false);
    const [note, setNote] = useState('');
    const [message, setMessage] = useState<string | null>(null);
    const [warnings, setWarnings] = useState<string[]>([]);
    const [failure, setFailure] = useState<string | null>(null);
    const [formError, setFormError] = useState<ApiError | null>(null);
    /** Which job is running, so only its own button shows it. */
    const [busy, setBusy] = useState<string | null>(null);

    const query = useQuery({
        queryKey: ['kelola', 'jadwal', team, month],
        queryFn: () =>
            kelola<RosterData>(
                `/tim/${team}/jadwal${month ? `?bulan=${month}` : ''}`,
            ),
        staleTime: 0,
    });
    const data = query.data;
    const m = data?.roster.month ?? month ?? '';
    const path = (rest: string) => `/tim/${team}/jadwal${rest}?bulan=${m}`;

    const job = async (name: string, work: () => Promise<void>) => {
        setBusy(name);
        setFailure(null);
        setFormError(null);
        setMessage(null);

        try {
            await work();

            return true;
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setFormError(e);
            setFailure(errorText(e));

            return false;
        } finally {
            setBusy(null);
        }
    };
    const run = (
        name: string,
        rest: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) =>
        job(name, async () => {
            const saved = await kelola<Saved & { warnings?: string[] }>(
                path(rest),
                { method, body },
            );
            setMessage(saved.message);
            setWarnings(saved.warnings ?? []);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jadwal', team],
            });
        });

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!data)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const { roster: r, members, draft } = data;
    const making =
        r.can.manage && (r.status === 'draft' || r.status === 'rejected');
    const filled = r.events.some((event) =>
        event.needs.some((need) => need.people.length > 0),
    );
    const ready =
        members.length > 0 &&
        (data.postsReady || r.events.some((event) => event.needs.length > 0));
    const openDraft = () =>
        router.push(`/kelola/jadwal/draf/${team}?bulan=${m}`);

    const upload = async () => {
        const result = await DocumentPicker.getDocumentAsync({
            type: [EXCEL],
            copyToCacheDirectory: true,
        });
        const file = result.assets?.[0];
        if (result.canceled || !file) return;
        const body = new FormData();
        body.append('file', {
            uri: file.uri,
            name: file.name,
            type: file.mimeType ?? EXCEL,
        } as unknown as Blob);
        if (await run('upload', '/unggah', 'POST', body)) openDraft();
    };
    // An empty draft shows the month as it is, ready to be changed.
    const byHand = async () => {
        if (draft || (await run('hand', '/draf', 'PUT', { rows: [] })))
            openDraft();
    };
    const set = (key: keyof EventForm) => (text: string) =>
        setForm((now) => now && { ...now, [key]: text });

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: `Jadwal ${data.team.name}` }} />
            <MonthBar
                label={r.label}
                onPrevious={() => setMonth(r.previous)}
                onNext={() => setMonth(r.next)}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure && !(form && formError) ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {warnings.map((w) => (
                <Notice key={w}>{w}</Notice>
            ))}
            {r.rejectionNote ? (
                <Notice>{`Perlu diperbaiki: ${r.rejectionNote}`}</Notice>
            ) : null}

            {making ? (
                <Steps
                    steps={[
                        {
                            title: 'Daftarkan anggota',
                            detail: members.length
                                ? `${members.length} anggota aktif`
                                : 'Nama mereka menjadi pilihan di template',
                            done: members.length > 0,
                            onPress: () => router.push(`/tim/${team}`),
                        },
                        {
                            title: 'Isi posisi petugas',
                            detail: data.postsReady
                                ? data.settings.services
                                      .map(
                                          (s) =>
                                              `${s.name} ${postTotal(s)} orang`,
                                      )
                                      .join(', ')
                                : 'Wajib diisi untuk tiap ibadah',
                            done: data.postsReady,
                            onPress: () =>
                                router.push(
                                    `/kelola/jadwal/posisi/${team}?bulan=${m}`,
                                ),
                        },
                        {
                            title: 'Unduh template Excel',
                            detail: 'Tanggal dan posisi sudah terisi, nama tinggal dipilih',
                            done: filled || !!draft,
                            locked: !ready,
                            busy: busy === 'template',
                            onPress: () =>
                                void job('template', () =>
                                    shareServerFile(
                                        `/kelola${path('/template')}`,
                                        `jadwal-${team}-${m}.xlsx`,
                                        `Template ${data.team.name} ${r.label}`,
                                        'excel',
                                    ),
                                ),
                        },
                        {
                            title: draft
                                ? 'Lanjutkan tinjauan'
                                : 'Unggah, lalu tinjau',
                            detail: draft
                                ? 'Draf tersimpan, belum masuk jadwal'
                                : 'Jadwal yang bentrok langsung ditandai',
                            done: filled && !draft,
                            locked: !ready,
                            busy: busy === 'upload',
                            onPress: () =>
                                draft ? openDraft() : void upload(),
                        },
                        {
                            title: r.can.submitPublishes
                                ? 'Setujui & terbitkan'
                                : 'Kirim untuk disetujui',
                            detail: r.can.submitPublishes
                                ? 'Jadwal langsung sampai ke anggota'
                                : 'Setelah Ketua dan Koordinator setuju, jadwal sampai ke anggota',
                            done: false,
                            locked: !filled || !!draft || !r.can.submit,
                            busy: busy === 'send',
                            onPress: () => void run('send', '/kirim', 'POST'),
                        },
                    ]}
                />
            ) : (
                <MenuList>
                    <MenuItem
                        icon={
                            r.status === 'published'
                                ? 'checkmark-circle-outline'
                                : 'time-outline'
                        }
                        title={r.statusLabel}
                        detail={
                            r.status === 'submitted'
                                ? `Ketua ${r.approvals.leader ? 'sudah' : 'belum'} setuju, Koordinator ${r.approvals.coordinator ? 'sudah' : 'belum'} setuju`
                                : undefined
                        }
                    />
                </MenuList>
            )}

            {r.can.approve || r.can.reject ? (
                <View style={{ flexDirection: 'row', gap: space.md }}>
                    {r.can.reject ? (
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Kembalikan"
                                variant="outline"
                                onPress={() => setRejecting(true)}
                            />
                        </View>
                    ) : null}
                    {r.can.approve ? (
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Setujui"
                                loading={busy === 'approve'}
                                onPress={() =>
                                    void run('approve', '/setujui', 'POST')
                                }
                            />
                        </View>
                    ) : null}
                </View>
            ) : null}

            <MenuList title="Lainnya">
                {r.can.manage && r.events.length > 0 && !(making && draft) ? (
                    <MenuItem
                        icon="create-outline"
                        title={
                            draft
                                ? 'Lanjutkan draf'
                                : making
                                  ? 'Isi tanpa Excel'
                                  : 'Ubah petugas'
                        }
                        value={busy === 'hand' ? 'Membuka…' : undefined}
                        onPress={() => void byHand()}
                    />
                ) : null}
                {making && draft ? (
                    <MenuItem
                        icon="cloud-upload-outline"
                        title="Unggah ulang Excel"
                        onPress={() =>
                            confirm(
                                'Ganti draf?',
                                'Draf yang sekarang diganti dengan isi berkas baru.',
                                'Pilih berkas',
                                () => void upload(),
                            )
                        }
                    />
                ) : null}
                {r.can.manage ? (
                    <MenuItem
                        icon="add"
                        title="Tambah ibadah khusus"
                        onPress={() => setForm(formOf(null, m))}
                    />
                ) : null}
                {r.events.length > 0 ? (
                    <MenuItem
                        icon="share-outline"
                        title="Bagikan sebagai gambar"
                        value={busy === 'share' ? 'Membuat…' : undefined}
                        onPress={() =>
                            void job('share', () =>
                                shareServerFile(
                                    `/kelola${path('/gambar')}`,
                                    `jadwal-${team}-${m}.jpg`,
                                    `Jadwal ${data.team.name} ${r.label}`,
                                ),
                            )
                        }
                    />
                ) : null}
                {r.can.withdraw ? (
                    <MenuItem
                        icon="arrow-undo-outline"
                        title="Tarik jadwal"
                        value={busy === 'withdraw' ? 'Menarik…' : undefined}
                        onPress={() =>
                            confirm(
                                'Tarik jadwal?',
                                `Jadwal ${r.label} kembali menjadi draf dan petugasnya diberi tahu.`,
                                'Tarik',
                                () => void run('withdraw', '/tarik', 'POST'),
                            )
                        }
                    />
                ) : null}
                {r.people.length > 0 ? (
                    <MenuItem
                        icon="stats-chart-outline"
                        title="Jumlah tugas per orang"
                        onPress={() => setCounting(true)}
                    />
                ) : null}
                {r.can.manage ? (
                    <MenuItem
                        icon="options-outline"
                        title="Aturan jadwal"
                        onPress={() =>
                            router.push(`/kelola/jadwal/pengaturan/${team}`)
                        }
                    />
                ) : null}
            </MenuList>

            {r.events.length > 0 ? (
                <SectionTitle>{`Ibadah ${r.label}`}</SectionTitle>
            ) : making ? null : (
                <Empty icon="calendar-clear-outline">
                    Belum ada ibadah bulan ini
                </Empty>
            )}
            {r.events.map((event) => {
                const missing = event.needs.reduce(
                    (sum, need) =>
                        sum + Math.max(0, need.needed - need.people.length),
                    0,
                );

                return (
                    <DutyCard
                        key={event.id}
                        folds
                        dateLabel={event.dateLabel}
                        title={event.name}
                        detail={`Mulai ${clock(event.startsAt)} · tiba ${clock(event.arriveBy)}`}
                        status={
                            missing ? `${missing} belum diassign` : 'Lengkap'
                        }
                        statusTone={missing ? 'muted' : 'success'}
                    >
                        <View style={{ gap: space.md }}>
                            {event.needs.length > 0 ? (
                                <PostList
                                    posts={event.needs.map((need) => ({
                                        key: need.positionId,
                                        position: need.position,
                                        names: need.people.map((p) => p.name),
                                        missing: Math.max(
                                            0,
                                            need.needed - need.people.length,
                                        ),
                                    }))}
                                    onPress={
                                        r.can.manage && !draft
                                            ? (key) => {
                                                  const need = event.needs.find(
                                                      (n) =>
                                                          n.positionId === key,
                                                  );
                                                  if (!need) return;
                                                  setPicked(
                                                      need.people.map((p) =>
                                                          String(p.userId),
                                                      ),
                                                  );
                                                  setNeeded(need.needed);
                                                  setAssigning({ event, need });
                                              }
                                            : undefined
                                    }
                                />
                            ) : null}
                            {r.can.manage ? (
                                <View
                                    style={{
                                        flexDirection: 'row',
                                        gap: space.md,
                                    }}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            title="Ubah"
                                            onPress={() =>
                                                setForm(formOf(event, m))
                                            }
                                        />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Button
                                            size="sm"
                                            variant="danger"
                                            title="Hapus"
                                            onPress={() =>
                                                confirm(
                                                    'Hapus ibadah?',
                                                    `${event.name}, ${event.dateLabel}`,
                                                    'Hapus',
                                                    () =>
                                                        void run(
                                                            'delete',
                                                            `/ibadah/${event.id}`,
                                                            'DELETE',
                                                        ),
                                                )
                                            }
                                        />
                                    </View>
                                </View>
                            ) : null}
                        </View>
                    </DutyCard>
                );
            })}

            <Sheet
                open={!!assigning}
                onClose={() => setAssigning(null)}
                title={assigning?.need.position ?? ''}
                detail={
                    assigning
                        ? `${assigning.event.name}, ${assigning.event.dateLabel}`
                        : undefined
                }
                footer={
                    <Button
                        title="Simpan"
                        loading={busy === 'assign'}
                        disabled={picked.length > needed}
                        onPress={async () => {
                            if (!assigning) return;
                            const { event, need } = assigning;
                            const at = `/ibadah/${event.id}`;
                            const position_id = need.positionId;
                            if (
                                (needed === need.needed ||
                                    (await run(
                                        'assign',
                                        `${at}/kebutuhan`,
                                        'PUT',
                                        { position_id, needed },
                                    ))) &&
                                (await run('assign', `${at}/petugas`, 'PUT', {
                                    position_id,
                                    user_ids: picked.map(Number),
                                }))
                            )
                                setAssigning(null);
                        }}
                    />
                }
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                    }}
                >
                    <Body>Jumlah petugas</Body>
                    <Stepper
                        label="petugas"
                        value={needed}
                        onChange={setNeeded}
                    />
                </View>
                {picked.length > needed ? (
                    <Notice tone="error">
                        Pilih paling banyak {needed} orang.
                    </Notice>
                ) : null}
                <MultiChips
                    options={members.map((p) => ({
                        value: String(p.userId),
                        label: withCount(p, r.people),
                    }))}
                    value={picked}
                    onChange={setPicked}
                />
            </Sheet>

            <Sheet
                open={!!form}
                onClose={() => {
                    setFailure(null);
                    setForm(null);
                }}
                title={form?.id ? 'Ubah ibadah' : 'Ibadah khusus'}
                footer={
                    <Button
                        title="Simpan"
                        loading={busy === 'event'}
                        onPress={async () => {
                            if (!form) return;
                            const { id, ...values } = form;
                            const body = Object.fromEntries(
                                Object.entries(values).map(([key, value]) => [
                                    key,
                                    value || null,
                                ]),
                            );
                            if (
                                await run(
                                    'event',
                                    id ? `/ibadah/${id}` : '/ibadah',
                                    id ? 'PUT' : 'POST',
                                    body,
                                )
                            )
                                setForm(null);
                        }}
                    />
                }
            >
                {form ? (
                    <>
                        <Field
                            label="Nama"
                            placeholder="mis. Ibadah Natal"
                            value={form.name}
                            onChangeText={set('name')}
                            error={formError?.field('name')}
                        />
                        <View style={{ gap: space.sm }}>
                            <Body size={14}>Jenis ibadah</Body>
                            <Segmented
                                options={[
                                    {
                                        value: 'raya' as const,
                                        label: 'Ibadah Raya',
                                    },
                                    {
                                        value: 'komisi' as const,
                                        label: 'Komisi',
                                    },
                                ]}
                                value={form.kind}
                                onChange={(kind) =>
                                    setForm((now) => now && { ...now, kind })
                                }
                            />
                        </View>
                        <DateField
                            label="Tanggal"
                            value={form.date}
                            onChangeText={set('date')}
                            error={formError?.field('date')}
                        />
                        <TimeField
                            label="Jam mulai"
                            value={form.starts_at}
                            onChangeText={set('starts_at')}
                            error={formError?.field('starts_at')}
                        />
                        <TimeField
                            label="Jam latihan"
                            optional
                            value={form.rehearsal_at}
                            onChangeText={set('rehearsal_at')}
                            error={formError?.field('rehearsal_at')}
                        />
                        <TimeField
                            label="Harus tiba"
                            optional
                            value={form.arrive_by}
                            onChangeText={set('arrive_by')}
                            error={formError?.field('arrive_by')}
                        />
                        <Field
                            label="Tempat"
                            placeholder="Opsional"
                            value={form.venue}
                            onChangeText={set('venue')}
                        />
                        <Field
                            label="Jadwal latihan"
                            placeholder="Opsional"
                            multiline
                            value={form.rehearsal_notes}
                            onChangeText={set('rehearsal_notes')}
                        />
                        <Field
                            label="Daftar lagu"
                            placeholder="Opsional"
                            multiline
                            value={form.songs}
                            onChangeText={set('songs')}
                        />
                        <Field
                            label="Catatan"
                            placeholder="Opsional"
                            multiline
                            value={form.notes}
                            onChangeText={set('notes')}
                        />
                    </>
                ) : null}
            </Sheet>

            <Sheet
                open={rejecting}
                onClose={() => setRejecting(false)}
                title="Kembalikan jadwal"
                footer={
                    <Button
                        title="Kembalikan"
                        disabled={!note.trim()}
                        loading={busy === 'reject'}
                        onPress={async () => {
                            if (
                                await run('reject', '/kembalikan', 'POST', {
                                    note,
                                })
                            ) {
                                setRejecting(false);
                                setNote('');
                            }
                        }}
                    />
                }
            >
                <Field
                    label="Yang perlu diperbaiki"
                    multiline
                    value={note}
                    onChangeText={setNote}
                />
            </Sheet>

            <Sheet
                open={counting}
                onClose={() => setCounting(false)}
                title="Jumlah tugas per orang"
                detail={r.label}
            >
                <CountList people={draft?.people ?? r.people} weeks={r.weeks} />
            </Sheet>
        </Screen>
    );
}
