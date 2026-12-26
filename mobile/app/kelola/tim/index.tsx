import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
    Button,
    Chips,
    Empty,
    ErrorState,
    Field,
    HeaderButton,
    Heading,
    InfoRow,
    Label,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Screen,
    Select,
    Toggle,
} from '@/components/ui';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';
import { space, usePalette } from '@/theme';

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
    const c = usePalette();
    const queryClient = useQueryClient();
    // null = teams outside any bidang; undefined = first bidang.
    const [picked, setPicked] = useState<number | null | undefined>(undefined);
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

    const allDivisions = list.data?.divisions ?? [];
    const loose = (list.data?.teams ?? []).filter((t) => !t.divisionId);
    const chosen =
        picked === undefined ? (allDivisions[0]?.id ?? null) : picked;
    const current = allDivisions.find((d) => d.id === chosen) ?? null;
    const shown = (list.data?.teams ?? []).filter(
        (t) => (t.divisionId ?? null) === (current?.id ?? null),
    );
    const bidangOptions = [
        ...allDivisions.map((d) => ({ value: String(d.id), label: d.name })),
        ...(loose.length > 0 ? [{ value: 'none', label: 'Tanpa bidang' }] : []),
    ];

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
                            label="Tim baru"
                            onPress={() =>
                                setForm({
                                    kind: 'team',
                                    id: null,
                                    name: '',
                                    description: '',
                                    division_id: current
                                        ? String(current.id)
                                        : null,
                                    leader_email: '',
                                    is_active: true,
                                })
                            }
                        />
                    ),
                }}
            />
            {message ? <Notice tone="success">{message}</Notice> : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}

            {form ? (
                <Panel>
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
                                label="Keterangan"
                                placeholder="Opsional"
                                value={form.description}
                                onChangeText={(t) =>
                                    setForm({ ...form, description: t })
                                }
                                error={error?.field('description')}
                            />
                            <Select
                                label="Bidang"
                                placeholder="Opsional"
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
                                    label="Email Ketua Tim"
                                    placeholder="Opsional"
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
                            label="Email Kepala Bidang"
                            placeholder="Opsional"
                            autoCapitalize="none"
                            keyboardType="email-address"
                            value={form.head_email}
                            onChangeText={(t) =>
                                setForm({ ...form, head_email: t })
                            }
                            error={error?.field('head_email')}
                        />
                    )}
                    <View style={{ flexDirection: 'row', gap: space.sm }}>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Batal"
                                variant="outline"
                                onPress={() => setForm(null)}
                            />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Button
                                title="Simpan"
                                loading={busy}
                                onPress={save}
                            />
                        </View>
                    </View>
                </Panel>
            ) : null}

            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}

            {list.data ? (
                <View style={{ gap: space.sm }}>
                    <Label>Bidang</Label>
                    <Chips
                        options={[
                            ...bidangOptions,
                            { value: 'new', label: '+ Bidang' },
                        ]}
                        value={current ? String(current.id) : 'none'}
                        onChange={(v) => {
                            if (v === 'new') {
                                setForm({
                                    kind: 'division',
                                    id: null,
                                    name: '',
                                    head_email: '',
                                });
                            } else {
                                setPicked(v === 'none' ? null : Number(v));
                            }
                        }}
                    />
                </View>
            ) : null}

            {current ? (
                <MenuList title={current.name} inset={space.lg}>
                    <InfoRow
                        label="Kepala Bidang"
                        value={current.head?.name ?? 'Belum ditunjuk'}
                    />
                    <InfoRow label="Jumlah tim" value={current.teams} />
                    <MenuItem
                        title="Ubah bidang"
                        onPress={() =>
                            setForm({
                                kind: 'division',
                                id: current.id,
                                name: current.name,
                                head_email: current.head?.email ?? '',
                            })
                        }
                    />
                    <MenuItem
                        title="Hapus bidang"
                        danger
                        onPress={() =>
                            confirm(
                                'Hapus bidang?',
                                `Tim di ${current.name} tetap ada, hanya dilepas dari bidang ini.`,
                                'Hapus',
                                () =>
                                    void run(
                                        `/tim/bidang/${current.id}`,
                                        'DELETE',
                                    ),
                            )
                        }
                    />
                </MenuList>
            ) : null}

            {list.data ? (
                shown.length === 0 ? (
                    <Empty>
                        {current
                            ? `Belum ada tim di ${current.name}.`
                            : 'Belum ada tim.'}
                    </Empty>
                ) : (
                    <MenuList
                        title={
                            current
                                ? `Tim di ${current.name}`
                                : 'Tim tanpa bidang'
                        }
                        inset={space.lg}
                        footer="Ketuk tim untuk membuka anggota dan jadwalnya."
                    >
                        {shown.map((t) => (
                            <MenuItem
                                key={t.id}
                                eyebrow={t.isActive ? undefined : 'Nonaktif'}
                                title={t.name}
                                detail={`${t.members} orang${t.leaders.length ? ` · Ketua: ${t.leaders.join(', ')}` : ''}`}
                                onPress={() => router.push(`/tim/${t.id}`)}
                                accessory={
                                    <Pressable
                                        accessibilityRole="button"
                                        accessibilityLabel={`Ubah ${t.name}`}
                                        hitSlop={10}
                                        onPress={() =>
                                            setForm({
                                                kind: 'team',
                                                id: t.id,
                                                name: t.name,
                                                description:
                                                    t.description ?? '',
                                                division_id: t.divisionId
                                                    ? String(t.divisionId)
                                                    : null,
                                                leader_email: '',
                                                is_active: t.isActive,
                                            })
                                        }
                                    >
                                        <Ionicons
                                            name="create-outline"
                                            size={18}
                                            color={c.muted}
                                        />
                                    </Pressable>
                                }
                            />
                        ))}
                    </MenuList>
                )
            ) : null}
        </Screen>
    );
}
