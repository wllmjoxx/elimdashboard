import { useQuery, useQueryClient } from '@tanstack/react-query';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
    Body,
    ErrorState,
    Heading,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Panel,
    Pill,
    Screen,
    Segmented,
    Toggle,
} from '@/components/ui';
import {
    confirm,
    errorText,
    kelola,
    pickPicture,
    type Saved,
} from '@/lib/kelola';
import { sf, space, usePalette } from '@/theme';

type Church = {
    id: number;
    name: string;
    slug: string;
    address: string | null;
    whatsapp: string | null;
    isActive: boolean;
    usersCount: number;
    logoUrl: string | null;
    faviconUrl: string | null;
    logoAdaptive: boolean;
};

type Role = { name: string; label: string; permissions: string[] };

type Data = { churches: Church[]; roles: Role[]; canBrand: boolean };

type Kind = 'logo' | 'favicon';

// Same output as the website's crop dialog: PNG, logo max 1200 px wide,
// tab icon a 512 px square.
const OUT: Record<Kind, number> = { logo: 1200, favicon: 512 };

/** Kelola › Cabang & Akses: branches, their logo, and what each role may do. */
export default function CoreAdmin() {
    const [tab, setTab] = useState<'cabang' | 'akses'>('cabang');
    const list = useQuery({
        queryKey: ['kelola', 'cabang'],
        queryFn: () => kelola<Data>('/cabang'),
    });

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen options={{ title: 'Cabang & Akses' }} />
            <Segmented
                options={[
                    { value: 'cabang', label: 'Cabang' },
                    { value: 'akses', label: 'Hak akses' },
                ]}
                value={tab}
                onChange={setTab}
            />
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {tab === 'cabang' ? (
                list.data?.churches.map((church) => (
                    <ChurchCard
                        key={church.id}
                        church={church}
                        canBrand={list.data.canBrand}
                    />
                ))
            ) : list.data ? (
                <MenuList
                    title="Peran"
                    inset={space.lg}
                    footer="Ketuk peran untuk melihat izinnya."
                >
                    {list.data.roles.map((role) => (
                        <RoleCard key={role.name} role={role} />
                    ))}
                </MenuList>
            ) : null}
        </Screen>
    );
}

function ChurchCard({
    church,
    canBrand,
}: {
    church: Church;
    canBrand: boolean;
}) {
    const c = usePalette();
    const queryClient = useQueryClient();
    const [busy, setBusy] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);

    const send = async (key: string, fill: (body: FormData) => void) => {
        setBusy(key);
        setFailure(null);
        try {
            const body = new FormData();
            fill(body);
            const saved = await kelola<Saved>(
                `/cabang/${church.id}/identitas`,
                {
                    method: 'POST',
                    body,
                },
            );
            setMessage(saved.message);
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'cabang'],
            });
        } catch (e) {
            setFailure(errorText(e));
        } finally {
            setBusy(null);
        }
    };

    const pick = async (kind: Kind) => {
        const picked = await pickPicture(OUT[kind], {
            aspect: kind === 'favicon' ? [1, 1] : undefined,
            png: true,
        });
        if (picked) await send(kind, (body) => body.append(kind, picked.part));
    };

    return (
        <View style={{ gap: space.xl }}>
            <Panel>
                <View
                    style={{
                        flexDirection: 'row',
                        gap: space.md,
                        alignItems: 'center',
                    }}
                >
                    <View
                        style={{
                            width: 60,
                            height: 60,
                            borderRadius: 14,
                            backgroundColor: c.fill,
                            alignItems: 'center',
                            justifyContent: 'center',
                            overflow: 'hidden',
                        }}
                    >
                        {church.logoUrl ? (
                            <Image
                                source={church.logoUrl}
                                style={{ width: 52, height: 52 }}
                                contentFit="contain"
                            />
                        ) : (
                            <Ionicons
                                name="business-outline"
                                size={26}
                                color={c.muted}
                            />
                        )}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                        <Heading size={19}>{church.name}</Heading>
                        <Body muted size={15}>
                            {church.usersCount} pengguna
                            {church.whatsapp ? ` · WA ${church.whatsapp}` : ''}
                        </Body>
                        {!church.isActive ? (
                            <Pill tone="muted">Nonaktif</Pill>
                        ) : null}
                    </View>
                </View>
                {church.address ? (
                    <View
                        style={{
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: c.border,
                            paddingTop: space.md,
                            marginTop: space.xs,
                        }}
                    >
                        <Body size={15}>{church.address}</Body>
                    </View>
                ) : null}
            </Panel>

            {canBrand ? (
                <>
                    <MenuList
                        title="Logo & ikon tab"
                        footer="Gunakan logo PNG transparan. Ikon tab dipotong persegi."
                    >
                        <MenuItem
                            icon="image-outline"
                            tone="flame"
                            title={
                                church.logoUrl ? 'Ganti logo' : 'Pasang logo'
                            }
                            value={busy === 'logo' ? 'Mengunggah…' : undefined}
                            onPress={() => void pick('logo')}
                        />
                        <MenuItem
                            icon="apps-outline"
                            tone="sky"
                            title={
                                church.faviconUrl
                                    ? 'Ganti ikon tab'
                                    : 'Pasang ikon tab'
                            }
                            value={
                                busy === 'favicon' ? 'Mengunggah…' : undefined
                            }
                            onPress={() => void pick('favicon')}
                        />
                        {church.logoUrl ? (
                            <MenuItem
                                icon="trash-outline"
                                danger
                                title="Hapus logo"
                                onPress={() =>
                                    confirm(
                                        'Hapus logo?',
                                        'Website balik pakai nama saja.',
                                        'Hapus',
                                        () =>
                                            void send('remove', (b) =>
                                                b.append('remove_logo', '1'),
                                            ),
                                    )
                                }
                            />
                        ) : null}
                        {church.faviconUrl ? (
                            <MenuItem
                                icon="trash-outline"
                                danger
                                title="Hapus ikon tab"
                                onPress={() =>
                                    confirm(
                                        'Hapus ikon tab?',
                                        'Pakai ikon bawaan.',
                                        'Hapus',
                                        () =>
                                            void send('remove', (b) =>
                                                b.append('remove_favicon', '1'),
                                            ),
                                    )
                                }
                            />
                        ) : null}
                    </MenuList>
                    <Toggle
                        label="Sesuaikan warna dengan tema"
                        hint="Putih jadi hitam di tema terang, hitam jadi putih di tema gelap. Khusus logo transparan."
                        value={church.logoAdaptive}
                        onChange={(value) =>
                            void send('adaptive', (b) =>
                                b.append('logo_adaptive', value ? '1' : '0'),
                            )
                        }
                    />
                </>
            ) : null}
            {failure ? (
                <Notice tone="error" island>
                    {failure}
                </Notice>
            ) : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
        </View>
    );
}

function RoleCard({ role }: { role: Role }) {
    const c = usePalette();
    const [open, setOpen] = useState(false);
    const all = role.permissions.includes('*');

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((o) => !o)}
            style={({ pressed }) => ({
                paddingHorizontal: space.lg,
                paddingVertical: space.md + 2,
                gap: space.sm,
                backgroundColor: pressed ? c.pressed : c.card,
            })}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                }}
            >
                <Text
                    style={{
                        ...sf.body,
                        flex: 1,
                        fontSize: 17,
                        letterSpacing: -0.4,
                        color: c.text,
                    }}
                >
                    {role.label}
                </Text>
                <Text style={{ ...sf.body, fontSize: 17, color: c.muted }}>
                    {all ? 'Semua akses' : `${role.permissions.length} izin`}
                </Text>
                {all ? null : (
                    <Ionicons
                        name={open ? 'chevron-up' : 'chevron-down'}
                        size={18}
                        color={c.tertiary}
                    />
                )}
            </View>
            {open && !all ? (
                <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
                >
                    {role.permissions.length === 0 ? (
                        <Body muted size={15}>
                            Belum ada izin.
                        </Body>
                    ) : (
                        role.permissions.map((p) => (
                            <Pill key={p} tone="muted">
                                {p}
                            </Pill>
                        ))
                    )}
                </View>
            ) : null}
        </Pressable>
    );
}
