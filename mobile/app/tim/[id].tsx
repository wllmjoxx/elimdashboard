import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import {
    Body,
    Button,
    Chips,
    Empty,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    MenuItem,
    MenuList,
    MultiChips,
    Notice,
    Panel,
    Screen,
    Segmented,
    Select,
} from '@/components/ui';
import { Sheet } from '@/components/sheet';
import { api, ApiError } from '@/lib/api';
import type {
    EmailCheckResult,
    TeamDetail,
    TeamMemberRow,
    TeamRoleRow,
} from '@/lib/types';
import { space, usePalette } from '@/theme';

type Tab = 'anggota' | 'peran' | 'akses';

/**
 * One team: members by email (checked first, with warnings), custom roles
 * waiting for the Koordinator, and what Pengurus may do.
 */
export default function TeamScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const queryClient = useQueryClient();
    const [tab, setTab] = useState<Tab>('anggota');
    const [message, setMessage] = useState<string | null>(null);
    const query = useQuery({
        queryKey: ['team', id],
        queryFn: () => api<{ team: TeamDetail }>(`/pelayanan/tim/${id}`),
        staleTime: 0,
    });
    const done = (text: string) => {
        setMessage(text);
        void queryClient.invalidateQueries({ queryKey: ['team', id] });
        void queryClient.invalidateQueries({ queryKey: ['service-home'] });
    };

    if (query.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (!query.data)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const team = query.data.team;
    // Members see who is in the team; the rest is for who may change it.
    const tabs: { value: Tab; label: string }[] = [
        { value: 'anggota', label: `Anggota (${team.members.length})` },
        ...(team.can.roles || team.pendingRoles > 0
            ? [
                  {
                      value: 'peran' as const,
                      label: `Akses${team.pendingRoles > 0 ? ` (${team.pendingRoles})` : ''}`,
                  },
              ]
            : []),
        ...(team.can.officerAccess
            ? [{ value: 'akses' as const, label: 'Pengurus' }]
            : []),
    ];

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen options={{ title: team.name }} />
            <Panel>
                {team.division ? <Label>{team.division}</Label> : null}
                <Heading size={22}>{team.name}</Heading>
                {team.position || team.head ? (
                    <Body muted size={15}>
                        {[
                            team.position,
                            team.head && `Kepala Bidang: ${team.head}`,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Body>
                ) : null}
            </Panel>
            <MenuList>
                <MenuItem
                    icon="calendar-outline"
                    title="Jadwal tim"
                    onPress={() => router.push(`/jadwal-tim/${team.id}`)}
                />
                {team.can.members ? (
                    <MenuItem
                        icon="create-outline"
                        title="Susun jadwal"
                        onPress={() => router.push(`/kelola/jadwal/${team.id}`)}
                    />
                ) : null}
                {team.can.members ? (
                    <MenuItem
                        icon="checkmark-done"
                        title="Absensi"
                        onPress={() =>
                            router.push(`/kelola/absensi/${team.id}`)
                        }
                    />
                ) : null}
            </MenuList>
            {message ? <Notice tone="success">{message}</Notice> : null}
            {tabs.length > 1 ? (
                <Segmented
                    options={tabs}
                    value={tab}
                    onChange={(value) => {
                        setTab(value);
                        setMessage(null);
                    }}
                />
            ) : null}
            {tab === 'anggota' ? <Members team={team} onDone={done} /> : null}
            {tab === 'peran' ? <Roles team={team} onDone={done} /> : null}
            {tab === 'akses' ? <Access team={team} onDone={done} /> : null}
        </Screen>
    );
}

const tone: Record<EmailCheckResult['status'], 'success' | 'info' | 'error'> = {
    ready: 'success',
    pending: 'info',
    unregistered: 'info',
    already: 'info',
    blocked: 'error',
    invalid: 'error',
};

function Members({
    team,
    onDone,
}: {
    team: TeamDetail;
    onDone: (text: string) => void;
}) {
    const c = usePalette();
    const [adding, setAdding] = useState(false);
    const [managing, setManaging] = useState<TeamMemberRow | null>(null);
    // Closes the sheet first, so the result is seen on the page.
    const act = (run: () => void) => {
        setManaging(null);
        run();
    };
    const [emails, setEmails] = useState('');
    const [level, setLevel] = useState(team.levels.at(-1)?.value ?? 'member');
    const [results, setResults] = useState<{
        emails: string;
        items: EmailCheckResult[];
    } | null>(null);
    const check = useMutation({
        mutationFn: () =>
            api<{ results: EmailCheckResult[] }>(
                `/pelayanan/tim/${team.id}/anggota/cek`,
                { method: 'POST', body: { emails } },
            ),
        onSuccess: (data) => setResults({ emails, items: data.results }),
    });
    const add = useMutation({
        mutationFn: () =>
            api<{ message: string }>(`/pelayanan/tim/${team.id}/anggota`, {
                method: 'POST',
                body: { emails, level },
            }),
        onSuccess: (data) => {
            setEmails('');
            setResults(null);
            setAdding(false);
            onDone(data.message);
        },
    });
    const update = useMutation({
        mutationFn: ({
            member,
            next,
        }: {
            member: TeamMemberRow;
            next: string;
        }) =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/anggota/${member.id}`,
                {
                    method: 'PUT',
                    body: {
                        level: next,
                        team_role_id: member.role?.id ?? null,
                    },
                },
            ),
        onSuccess: (data) => onDone(data.message),
    });
    const remove = useMutation({
        mutationFn: (member: TeamMemberRow) =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/anggota/${member.id}`,
                { method: 'DELETE' },
            ),
        onSuccess: (data) => onDone(data.message),
    });
    const resend = useMutation({
        mutationFn: (member: TeamMemberRow) =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/anggota/${member.id}/undang-ulang`,
                { method: 'POST' },
            ),
        onSuccess: (data) => onDone(data.message),
        onError: (err) =>
            Alert.alert(
                'Belum bisa dikirim',
                err instanceof ApiError ? err.message : 'Coba lagi nanti.',
            ),
    });
    const fresh = results?.emails === emails;
    const addable = fresh
        ? results.items.filter((item) => item.canAdd).length
        : 0;
    const error =
        check.error instanceof ApiError
            ? check.error
            : add.error instanceof ApiError
              ? add.error
              : null;

    return (
        <>
            {team.can.members ? (
                <Button
                    title="Tambah anggota"
                    icon="person-add-outline"
                    onPress={() => setAdding(true)}
                />
            ) : null}
            <Sheet
                open={adding}
                onClose={() => setAdding(false)}
                title="Tambah anggota"
                footer={
                    <Button
                        title={
                            addable > 0
                                ? `Tambahkan ${addable} orang`
                                : 'Cek email'
                        }
                        disabled={!emails.trim()}
                        loading={check.isPending || add.isPending}
                        onPress={() =>
                            addable > 0 ? add.mutate() : check.mutate()
                        }
                    />
                }
            >
                <Field
                    label="Email"
                    hint="Pisahkan dengan koma atau baris baru."
                    value={emails}
                    onChangeText={setEmails}
                    multiline
                    autoCapitalize="none"
                    keyboardType="email-address"
                    error={error?.field('emails') ?? error?.field('level')}
                />
                <Select
                    label="Sebagai"
                    options={team.levels}
                    value={level}
                    onChange={setLevel}
                />
                {fresh
                    ? results.items.map((item) => (
                          <Notice key={item.email} tone={tone[item.status]}>
                              {item.email}
                              {item.name ? ` (${item.name})` : ''}:{' '}
                              {item.message}
                          </Notice>
                      ))
                    : null}
            </Sheet>
            <Sheet
                open={!!managing}
                onClose={() => setManaging(null)}
                title={managing?.name ?? managing?.email ?? ''}
                detail={managing?.levelLabel}
            >
                {managing ? (
                    <MenuList>
                        {managing.canResend ? (
                            <MenuItem
                                icon="mail-outline"
                                title="Kirim ulang undangan"
                                detail={
                                    managing.resendIn > 0
                                        ? `Bisa lagi ${managing.resendIn} menit lagi`
                                        : undefined
                                }
                                onPress={
                                    managing.resendIn > 0
                                        ? undefined
                                        : () =>
                                              act(() => resend.mutate(managing))
                                }
                            />
                        ) : null}
                        {managing.canManage
                            ? team.levels
                                  .filter(
                                      (option) =>
                                          option.value !== managing.level,
                                  )
                                  .map((option) => (
                                      <MenuItem
                                          key={option.value}
                                          icon="swap-vertical"
                                          title={`Jadikan ${option.label}`}
                                          onPress={() =>
                                              act(() =>
                                                  update.mutate({
                                                      member: managing,
                                                      next: option.value,
                                                  }),
                                              )
                                          }
                                      />
                                  ))
                            : null}
                        {managing.canManage ? (
                            <MenuItem
                                icon="person-remove-outline"
                                danger
                                title="Keluarkan dari tim"
                                onPress={() =>
                                    Alert.alert(
                                        'Keluarkan dari tim?',
                                        managing.name ?? managing.email,
                                        [
                                            { text: 'Batal', style: 'cancel' },
                                            {
                                                text: 'Keluarkan',
                                                style: 'destructive',
                                                onPress: () =>
                                                    act(() =>
                                                        remove.mutate(managing),
                                                    ),
                                            },
                                        ],
                                    )
                                }
                            />
                        ) : null}
                    </MenuList>
                ) : null}
            </Sheet>
            {update.isError || remove.isError ? (
                <ErrorState error={update.error ?? remove.error} />
            ) : null}
            {team.members.length > 0 ? (
                <MenuList inset={space.lg}>
                    {team.members.map((member) => (
                        <MenuItem
                            key={member.id}
                            eyebrow={
                                member.status === 'active'
                                    ? member.levelLabel
                                    : `${member.levelLabel} · ${member.statusLabel}`
                            }
                            title={member.name ?? member.email}
                            detail={[
                                member.name ? member.email : null,
                                member.role
                                    ? `${member.role.name}${member.role.approved ? '' : ' (belum disetujui)'}`
                                    : null,
                                member.tenure
                                    ? `Bergabung ${member.tenure} lalu`
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                            onPress={
                                member.canManage || member.canResend
                                    ? () => setManaging(member)
                                    : undefined
                            }
                        />
                    ))}
                </MenuList>
            ) : null}
        </>
    );
}

function Roles({
    team,
    onDone,
}: {
    team: TeamDetail;
    onDone: (text: string) => void;
}) {
    const c = usePalette();
    const [form, setForm] = useState<{
        role: TeamRoleRow | null;
        name: string;
        abilities: string[];
    } | null>(null);
    const [rejecting, setRejecting] = useState<{
        role: TeamRoleRow;
        note: string;
    } | null>(null);
    const save = useMutation({
        mutationFn: () =>
            api<{ message: string }>(
                form?.role
                    ? `/pelayanan/tim/${team.id}/peran/${form.role.id}`
                    : `/pelayanan/tim/${team.id}/peran`,
                {
                    method: form?.role ? 'PUT' : 'POST',
                    body: { name: form?.name, abilities: form?.abilities },
                },
            ),
        onSuccess: (data) => {
            setForm(null);
            onDone(data.message);
        },
    });
    const review = useMutation({
        mutationFn: ({
            role,
            decision,
            note,
        }: {
            role: TeamRoleRow;
            decision: 'approve' | 'reject';
            note?: string;
        }) =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/peran/${role.id}/tinjau`,
                { method: 'POST', body: { decision, note } },
            ),
        onSuccess: (data) => {
            setRejecting(null);
            onDone(data.message);
        },
    });
    const remove = useMutation({
        mutationFn: (role: TeamRoleRow) =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/peran/${role.id}`,
                { method: 'DELETE' },
            ),
        onSuccess: (data) => onDone(data.message),
    });
    const error = save.error instanceof ApiError ? save.error : null;

    return (
        <>
            <Body muted>
                Akses lanjutan memberi anggota izin tertentu. Akses baru aktif
                setelah disetujui Koordinator.
            </Body>
            {team.can.roles && !form ? (
                <Button
                    title="Akses baru"
                    onPress={() =>
                        setForm({ role: null, name: '', abilities: [] })
                    }
                />
            ) : null}
            {form ? (
                <Panel>
                    <Field
                        label="Nama akses"
                        value={form.name}
                        onChangeText={(name) => setForm({ ...form, name })}
                        error={error?.field('name')}
                    />
                    <Label>Akses</Label>
                    <MultiChips
                        options={team.abilityOptions}
                        value={form.abilities}
                        onChange={(abilities) =>
                            setForm({ ...form, abilities })
                        }
                    />
                    {error?.field('abilities') ? (
                        <Notice tone="error">{error.field('abilities')}</Notice>
                    ) : null}
                    <Button
                        title="Simpan"
                        loading={save.isPending}
                        onPress={() => save.mutate()}
                    />
                    <Button
                        title="Batal"
                        variant="outline"
                        onPress={() => setForm(null)}
                    />
                </Panel>
            ) : null}
            {review.isError || remove.isError ? (
                <ErrorState error={review.error ?? remove.error} />
            ) : null}
            {team.roles.length === 0 ? (
                <Empty>Belum ada akses lanjutan.</Empty>
            ) : null}
            {team.roles.map((role) => (
                <Panel key={role.id}>
                    <Label
                        color={
                            role.status === 'approved'
                                ? c.success
                                : role.status === 'pending'
                                  ? c.gold
                                  : c.cross
                        }
                    >
                        {role.statusLabel}
                    </Label>
                    <Heading size={17}>{role.name}</Heading>
                    <Body muted size={13}>
                        {role.abilityLabels.join(', ')}
                    </Body>
                    <Body muted size={12}>
                        Dibuat oleh {role.createdBy ?? '-'} · {role.holders}{' '}
                        pemegang{role.reviewNote ? ` · ${role.reviewNote}` : ''}
                    </Body>
                    {role.canReview && rejecting?.role.id !== role.id ? (
                        <View style={{ flexDirection: 'row', gap: space.sm }}>
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Setujui"
                                    loading={review.isPending}
                                    onPress={() =>
                                        review.mutate({
                                            role,
                                            decision: 'approve',
                                        })
                                    }
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Tolak"
                                    variant="outline"
                                    onPress={() =>
                                        setRejecting({ role, note: '' })
                                    }
                                />
                            </View>
                        </View>
                    ) : null}
                    {rejecting?.role.id === role.id ? (
                        <>
                            <Field
                                label="Alasan penolakan"
                                value={rejecting.note}
                                onChangeText={(note) =>
                                    setRejecting({ role, note })
                                }
                                multiline
                            />
                            <Button
                                title="Tolak akses"
                                variant="danger"
                                disabled={!rejecting.note.trim()}
                                loading={review.isPending}
                                onPress={() =>
                                    review.mutate({
                                        role,
                                        decision: 'reject',
                                        note: rejecting.note,
                                    })
                                }
                            />
                            <Button
                                title="Batal"
                                variant="outline"
                                onPress={() => setRejecting(null)}
                            />
                        </>
                    ) : null}
                    {role.canEdit ? (
                        <View style={{ flexDirection: 'row', gap: space.sm }}>
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Ubah"
                                    variant="outline"
                                    onPress={() =>
                                        setForm({
                                            role,
                                            name: role.name,
                                            abilities: role.abilities,
                                        })
                                    }
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Button
                                    title="Hapus"
                                    variant="outline"
                                    onPress={() =>
                                        Alert.alert(
                                            'Hapus akses',
                                            `Hapus "${role.name}"? Pemegangnya kehilangan akses ini.`,
                                            [
                                                {
                                                    text: 'Batal',
                                                    style: 'cancel',
                                                },
                                                {
                                                    text: 'Hapus',
                                                    style: 'destructive',
                                                    onPress: () =>
                                                        remove.mutate(role),
                                                },
                                            ],
                                        )
                                    }
                                />
                            </View>
                        </View>
                    ) : null}
                </Panel>
            ))}
        </>
    );
}

function Access({
    team,
    onDone,
}: {
    team: TeamDetail;
    onDone: (text: string) => void;
}) {
    const [abilities, setAbilities] = useState(team.officerAbilities);
    const save = useMutation({
        mutationFn: () =>
            api<{ message: string }>(
                `/pelayanan/tim/${team.id}/akses-pengurus`,
                { method: 'PUT', body: { abilities } },
            ),
        onSuccess: (data) => onDone(data.message),
    });

    return (
        <Panel>
            <Heading size={18}>Yang boleh dilakukan Pengurus</Heading>
            <Body muted>
                Centang semua untuk menyamakan akses Pengurus dengan Ketua.
            </Body>
            <MultiChips
                options={team.allAbilities}
                value={abilities}
                onChange={setAbilities}
            />
            {save.isError ? <ErrorState error={save.error} /> : null}
            {team.can.officerAccess ? (
                <>
                    <Button
                        title="Simpan akses"
                        loading={save.isPending}
                        onPress={() => save.mutate()}
                    />
                    <Button
                        title="Samakan dengan Ketua"
                        variant="outline"
                        onPress={() =>
                            setAbilities(
                                team.allAbilities.map((option) => option.value),
                            )
                        }
                    />
                </>
            ) : null}
        </Panel>
    );
}
