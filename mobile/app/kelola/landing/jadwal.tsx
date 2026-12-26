import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Body,
    ErrorState,
    Field,
    FormButtons,
    HeaderButton,
    Heading,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Screen,
    Select,
    Toggle,
    TrashButton,
} from '@/components/ui';
import { TimeField } from '@/components/date-picker';
import { space, usePalette } from '@/theme';
import { ApiError } from '@/lib/api';
import { confirm, errorText, kelola, type Saved } from '@/lib/kelola';

type Schedule = {
    id: number;
    category: string;
    name: string;
    day: number;
    startTime: string;
    location: string | null;
    isActive: boolean;
};

type Option<T> = { value: T; label: string };

type Data = {
    schedules: Schedule[];
    categories: Option<string>[];
    days: Option<number>[];
};

type Form = {
    id: number | null;
    category: string;
    name: string;
    day: string;
    start_time: string;
    location: string;
    is_active: boolean;
};

const EMPTY: Form = {
    id: null,
    category: 'raya',
    name: '',
    day: '0',
    start_time: '',
    location: '',
    is_active: true,
};

/** Kelola › Landing › Jadwal ibadah: the weekly services on the website. */
export default function ScheduleAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['kelola', 'landing', 'jadwal'],
        queryFn: () => kelola<Data>('/landing/jadwal'),
    });
    const [form, setForm] = useState<Form | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);
    const [error, setError] = useState<ApiError | null>(null);
    const [busy, setBusy] = useState(false);

    const run = async (fn: () => Promise<Saved>) => {
        setBusy(true);
        setFailure(null);
        setError(null);
        try {
            const saved = await fn();
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'landing', 'jadwal'],
            });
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
    if (query.isError)
        return (
            <ErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
            />
        );
    const data = query.data;
    const dayName = (day: number) =>
        data.days.find((d) => d.value === day)?.label ?? '';

    const save = async () => {
        if (!form) return;
        const { id, ...body } = form;
        const ok = await run(() =>
            kelola<Saved>(id ? `/landing/jadwal/${id}` : '/landing/jadwal', {
                method: id ? 'PUT' : 'POST',
                body: {
                    ...body,
                    day: Number(body.day),
                    location: body.location || null,
                },
            }),
        );
        if (ok) setForm(null);
    };

    return (
        <Screen
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
        >
            <Stack.Screen
                options={{
                    title: 'Jadwal ibadah',
                    headerRight: () => (
                        <HeaderButton
                            icon="add"
                            label="Jadwal baru"
                            onPress={() => setForm(EMPTY)}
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
                    <Heading size={18}>
                        {form.id ? 'Ubah jadwal' : 'Jadwal baru'}
                    </Heading>
                    <Select
                        label="Kategori"
                        value={form.category}
                        options={data.categories}
                        onChange={(category) =>
                            setForm((f) => f && { ...f, category })
                        }
                        error={error?.field('category')}
                    />
                    <Field
                        label="Nama kegiatan"
                        value={form.name}
                        onChangeText={(name) =>
                            setForm((f) => f && { ...f, name })
                        }
                        maxLength={120}
                        error={error?.field('name')}
                    />
                    <Select
                        label="Hari"
                        value={form.day}
                        options={data.days.map((d) => ({
                            value: String(d.value),
                            label: d.label,
                        }))}
                        onChange={(day) => setForm((f) => f && { ...f, day })}
                        error={error?.field('day')}
                    />
                    <TimeField
                        label="Jam mulai"
                        value={form.start_time}
                        onChangeText={(start_time) =>
                            setForm((f) => f && { ...f, start_time })
                        }
                        error={error?.field('start_time')}
                    />
                    <Field
                        label="Lokasi"
                        placeholder="Opsional"
                        value={form.location}
                        onChangeText={(location) =>
                            setForm((f) => f && { ...f, location })
                        }
                        maxLength={120}
                        error={error?.field('location')}
                    />
                    <Toggle
                        label="Tampilkan di website"
                        value={form.is_active}
                        onChange={(is_active) =>
                            setForm((f) => f && { ...f, is_active })
                        }
                    />
                    <FormButtons
                        busy={busy}
                        onSave={() => void save()}
                        onCancel={() => setForm(null)}
                    />
                </Panel>
            ) : null}

            {data.categories.map((category) => {
                const items = data.schedules.filter(
                    (s) => s.category === category.value,
                );
                if (items.length === 0) return null;

                return (
                    <MenuList
                        key={category.value}
                        title={category.label}
                        inset={space.lg}
                    >
                        {items.map((s) => (
                            <MenuItem
                                key={s.id}
                                eyebrow={
                                    s.isActive ? undefined : 'Disembunyikan'
                                }
                                title={s.name}
                                detail={`${dayName(s.day)} · ${s.startTime.replace(':', '.')}${s.location ? ` · ${s.location}` : ''}`}
                                onPress={() =>
                                    setForm({
                                        id: s.id,
                                        category: s.category,
                                        name: s.name,
                                        day: String(s.day),
                                        start_time: s.startTime,
                                        location: s.location ?? '',
                                        is_active: s.isActive,
                                    })
                                }
                                accessory={
                                    <TrashButton
                                        label={`Hapus ${s.name}`}
                                        onPress={() =>
                                            confirm(
                                                'Hapus jadwal?',
                                                `"${s.name}" hilang dari website.`,
                                                'Hapus',
                                                () =>
                                                    void run(() =>
                                                        kelola<Saved>(
                                                            `/landing/jadwal/${s.id}`,
                                                            {
                                                                method: 'DELETE',
                                                            },
                                                        ),
                                                    ),
                                            )
                                        }
                                    />
                                }
                            />
                        ))}
                    </MenuList>
                );
            })}
            {data.schedules.length === 0 ? (
                <Body muted>Belum ada jadwal.</Body>
            ) : null}
        </Screen>
    );
}
