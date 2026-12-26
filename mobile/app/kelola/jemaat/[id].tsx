import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import {
    Avatar,
    Body,
    Button,
    ErrorState,
    Field,
    Heading,
    Loading,
    MenuList,
    Notice,
    Panel,
    Pill,
    Screen,
    Select,
    Toggle,
} from '@/components/ui';
import { DateField } from '@/components/date-picker';
import { API_URL, ApiError, authHeaders } from '@/lib/api';
import { kelola, type Saved } from '@/lib/kelola';
import { sf, space, usePalette } from '@/theme';

type Data = {
    profile: {
        id: number;
        name: string;
        email: string;
        phone: string | null;
        status: string;
        statusLabel: string;
        nickname: string | null;
        photoUrl: string | null;
        birthDate: string | null;
        gender: string | null;
        address: string | null;
        membershipStatus: string;
        membershipLabel: string;
        joinedAt: string | null;
        baptized: boolean;
        deletionRequestedAt: string | null;
    };
    options: {
        membershipStatuses: { value: string; label: string }[];
        genders: { value: string; label: string }[];
    };
    can: { updateMembership: boolean };
};

function Row({ label, value }: { label: string; value: string | null }) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
                gap: space.md,
            }}
        >
            <Text
                style={{
                    ...sf.ui,
                    fontSize: 13,
                    color: c.muted,
                    width: 110,
                }}
            >
                {label}
            </Text>
            <Text
                style={{
                    ...sf.body,
                    fontSize: 15,
                    color: c.text,
                    flex: 1,
                }}
            >
                {value || '–'}
            </Text>
        </View>
    );
}

/** One member: contact details and church membership. */
export default function MemberDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const queryClient = useQueryClient();
    const detail = useQuery({
        queryKey: ['kelola', 'jemaat-detail', id],
        queryFn: () => kelola<Data>(`/jemaat/${id}`),
    });
    const [membership, setMembership] = useState<string | null>(null);
    const [joinedAt, setJoinedAt] = useState('');
    const [baptized, setBaptized] = useState(false);
    const [error, setError] = useState<ApiError | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const p = detail.data?.profile;
        if (!p) return;
        setMembership(p.membershipStatus);
        setJoinedAt(p.joinedAt ?? '');
        setBaptized(p.baptized);
    }, [detail.data]);

    const save = async () => {
        setBusy(true);
        setError(null);
        try {
            const saved = await kelola<Saved>(`/jemaat/${id}/keanggotaan`, {
                method: 'POST',
                body: {
                    membership_status: membership,
                    joined_at: joinedAt || null,
                    baptized,
                },
            });
            setMessage(saved.message ?? 'Tersimpan.');
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'jemaat'],
            });
        } catch (e) {
            setError(
                e instanceof ApiError ? e : new ApiError('Gagal menyimpan.', 0),
            );
        } finally {
            setBusy(false);
        }
    };

    if (detail.isPending)
        return (
            <Screen>
                <Loading />
            </Screen>
        );
    if (detail.isError)
        return (
            <Screen>
                <ErrorState
                    error={detail.error}
                    onRetry={() => void detail.refetch()}
                />
            </Screen>
        );
    const p = detail.data.profile;
    const gender =
        detail.data.options.genders.find((g) => g.value === p.gender)?.label ??
        null;

    return (
        <Screen>
            <Stack.Screen options={{ title: 'Pengguna' }} />
            <Panel tone="gold" style={{ alignItems: 'center', gap: space.sm }}>
                <Avatar
                    name={p.name}
                    size={84}
                    uri={
                        p.photoUrl
                            ? `${API_URL}/api/v1/kelola/jemaat/${p.id}/foto`
                            : null
                    }
                    headers={authHeaders()}
                />
                <Heading size={20}>{p.name}</Heading>
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                    <Pill tone={p.status === 'active' ? 'success' : 'muted'}>
                        {p.statusLabel}
                    </Pill>
                    <Pill tone="iris">{p.membershipLabel}</Pill>
                </View>
            </Panel>

            {p.deletionRequestedAt ? (
                <Notice tone="error">Jemaat ini minta datanya dihapus.</Notice>
            ) : null}

            <MenuList title="Kontak">
                <Row label="Panggilan" value={p.nickname} />
                <Row label="Email" value={p.email} />
                <Row label="HP/WA" value={p.phone} />
                <Row label="Lahir" value={p.birthDate} />
                <Row label="Jenis kelamin" value={gender} />
                <Row label="Alamat" value={p.address} />
            </MenuList>

            {detail.data.can.updateMembership ? (
                <Panel>
                    <Heading size={17}>Keanggotaan</Heading>
                    <Select
                        label="Status"
                        value={membership}
                        options={detail.data.options.membershipStatuses}
                        onChange={setMembership}
                        error={error?.field('membership_status')}
                    />
                    <DateField
                        label="Gabung sejak"
                        optional
                        value={joinedAt}
                        onChangeText={setJoinedAt}
                        error={error?.field('joined_at')}
                    />
                    <Toggle
                        label="Sudah baptis"
                        value={baptized}
                        onChange={setBaptized}
                    />
                    {message ? <Notice tone="success">{message}</Notice> : null}
                    <Button
                        title="Simpan"
                        loading={busy}
                        onPress={() => void save()}
                    />
                </Panel>
            ) : (
                <Body muted>Keanggotaan hanya dapat diubah oleh Admin.</Body>
            )}
        </Screen>
    );
}
