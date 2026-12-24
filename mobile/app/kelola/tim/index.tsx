import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    Empty,
    ErrorState,
    Field,
    HeaderButton,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
    Segmented,
    Select,
    Toggle,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { space } from '@/theme';

type Division = {
    id: number;
    name: string;
    head: { name: string; email: string } | null;
    teams: number;
};
type Team = {
    id: number;
    name: string;
    description: string | null;
    divisionId: number | null;
    division: string | null;
    isActive: boolean;
    members: number;
    coordinators: string[];
    leaders: string[];
};

type Form =
    | {
          kind: 'team';
          id: number | null;
          name: string;
          description: string;
          division_id: string | null;
          leader_email: string;
          is_active: boolean;
      }
    | { kind: 'division'; id: number | null; name: string; head_email: string };

/** Kelola › Tim: service teams and the bidang above them. */
export default function TeamsAdmin() {
    const queryClient = useQueryClient();
    const [view, setView] = useState<'tim' | 'bidang'>('tim');
    const [form, setForm] = useState<Form | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const list = useQuery({
        queryKey: ['kelola', 'tim'],
        queryFn: () => kelola<{ divisions: Division[]; teams: Team[] }>('/tim'),
    });

    const run = async (
        path: string,
        method: 'POST' | 'PUT' | 'DELETE',
        body?: unknown,
    ) => {
        setBusy(true);
        setError(null);
        setFailure(null);
        try {
            const saved = await kelola<Saved>(path, { method, body });
            setMessage(saved.message);
            setForm(null);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'tim'],
            });
        } catch (e) {
            if (e instanceof ApiError && Object.keys(e.errors).length)
                setError(e);
            else setFailure(errorText(e));
        } finally {
            setBusy(false);
        }
    };

    const save = () => {
        if (!form) return;
        if (form.kind === 'team') {
            const body = {
                name: form.name,
                description: form.description || null,
                division_id: form.division_id ? Number(form.division_id) : null,
                ...(form.id
                    ? { is_active: form.is_active }
                    : { leader_email: form.leader_email || null }),
            };
            void run(
                form.id ? `/tim/${form.id}` : '/tim',
                form.id ? 'PUT' : 'POST',
                body,
            );
        } else {
            void run(
                form.id ? `/tim/bidang/${form.id}` : '/tim/bidang',
                form.id ? 'PUT' : 'POST',
                {
                    name: form.name,
                    head_email: form.head_email || null,
                },
            );
        }
    };

    const divisions = (list.data?.divisions ?? []).map((d) => ({
        value: String(d.id),
        label: d.name,
    }));

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen
                options={{
                    title: 'Tim & bidang',
                    headerRight: () => (
                        <HeaderButton
                            icon="add"
                            label={view === 'tim' ? 'Tim baru' : 'Bidang baru'}
                            onPress={() =>
                                setForm(
                                    view === 'tim'
                                        ? {
                                              kind: 'team',
                                              id: null,
                                              name: '',
                                              description: '',
                                              division_id: null,
                                              leader_email: '',
                                              is_active: true,
                                          }
                                        : {
                                              kind: 'division',
                                              id: null,
                                              name: '',
                                              head_email: '',
                                          },
                                )
                            }
                        />
                    ),
                }}
            />
            <Segmented
                options={[
                    {
                        value: 'tim' as const,
                        label: `Tim · ${list.data?.teams.length ?? 0}`,
                    },
                    {
                        value: 'bidang' as const,
                        label: `Bidang · ${list.data?.divisions.length ?? 0}`,
                    },
                ]}
                value={view}
                onChange={setView}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}

            {form ? (
                <Panel tone="sky">
                    <Heading size={17}>
                        {form.kind === 'team'
                            ? form.id
                                ? 'Ubah tim'
                                : 'Tim baru'
                            : form.id
                              ? 'Ubah bidang'
                              : 'Bidang baru'}
                    </Heading>
                    <Field
                        label="Nama"
                        value={form.name}
                        onChangeText={(t) => setForm({ ...form, name: t })}
                        error={error?.field('name')}
                    />
                    {form.kind === 'team' ? (
                        <>
                            <Field
                                label="Keterangan (opsional)"
                                value={form.description}
                                onChangeText={(t) =>
                                    setForm({ ...form, description: t })
                                }
                                error={error?.field('description')}
                            />
                            <Select
                                label="Bidang (opsional)"
                                value={form.division_id}
                                options={divisions}
                                onChange={(v) =>
                                    setForm({ ...form, division_id: v })
                                }
                            />
                            {form.id ? (
                                <Toggle
                                    label="Aktif"
                                    value={form.is_active}
                                    onChange={(v) =>
                                        setForm({ ...form, is_active: v })
                                    }
                                />
                            ) : (
                                <Field
                                    label="Email Ketua Tim (opsional)"
                                    autoCapitalize="none"
                                    keyboardType="email-address"
                                    value={form.leader_email}
                                    onChangeText={(t) =>
                                        setForm({ ...form, leader_email: t })
                                    }
                                    error={error?.field('leader_email')}
                                    hint="Kami kirim undangan ke email ini."
                                />
                            )}
                        </>
                    ) : (
                        <Field
                            label="Email Kepala Bidang (opsional)"
                            autoCapitalize="none"
                            keyboardType="email-address"
                            value={form.head_email}
                            onChangeText={(t) =>
                                setForm({ ...form, head_email: t })
                            }
                            error={error?.field('head_email')}
                        />
                    )}
                    <Button title="Simpan" loading={busy} onPress={save} />
                    <Button
                        title="Batal"
                        variant="outline"
                        onPress={() => setForm(null)}
                    />
                </Panel>
            ) : null}

            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}

            {view === 'tim' ? (
                list.data?.teams.length === 0 ? (
                    <Empty>Belum ada tim.</Empty>
                ) : (
                    list.data?.teams.map((t) => (
                        <Panel
                            key={t.id}
                            onPress={() => router.push(`/tim/${t.id}`)}
                        >
                            <Actions>
                                {t.division ? (
                                    <Pill tone="iris">{t.division}</Pill>
                                ) : null}
                                {!t.isActive ? (
                                    <Pill tone="muted">Nonaktif</Pill>
                                ) : null}
                            </Actions>
                            <Heading size={17}>{t.name}</Heading>
                            <Body muted size={13}>
                                {t.members} orang
                                {t.leaders.length
                                    ? ` · Ketua: ${t.leaders.join(', ')}`
                                    : ''}
                            </Body>
                            <Actions>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    title="Ubah"
                                    onPress={() =>
                                        setForm({
                                            kind: 'team',
                                            id: t.id,
                                            name: t.name,
                                            description: t.description ?? '',
                                            division_id: t.divisionId
                                                ? String(t.divisionId)
                                                : null,
                                            leader_email: '',
                                            is_active: t.isActive,
                                        })
                                    }
                                />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    icon="calendar-outline"
                                    title="Jadwal"
                                    onPress={() =>
                                        router.push(`/kelola/jadwal/${t.id}`)
                                    }
                                />
                            </Actions>
                        </Panel>
                    ))
                )
            ) : (
                <View style={{ gap: space.lg }}>
                    {list.data?.divisions.length === 0 ? (
                        <Empty>Belum ada bidang.</Empty>
                    ) : null}
                    {list.data?.divisions.map((d) => (
                        <Panel key={d.id}>
                            <Heading size={17}>{d.name}</Heading>
                            <Body muted size={13}>
                                {d.teams} tim
                                {d.head ? ` · Kepala: ${d.head.name}` : ''}
                            </Body>
                            <Actions>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    title="Ubah"
                                    onPress={() =>
                                        setForm({
                                            kind: 'division',
                                            id: d.id,
                                            name: d.name,
                                            head_email: d.head?.email ?? '',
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
                                            'Hapus bidang?',
                                            `Tim di ${d.name} tetap ada, cuma lepas dari bidang ini.`,
                                            'Hapus',
                                            () =>
                                                void run(
                                                    `/tim/bidang/${d.id}`,
                                                    'DELETE',
                                                ),
                                        )
                                    }
                                />
                            </Actions>
                        </Panel>
                    ))}
                </View>
            )}
        </Screen>
    );
}
