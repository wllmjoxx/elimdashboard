import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
    Actions,
    Body,
    Button,
    ErrorState,
    Heading,
    Loading,
    Notice,
    Panel,
    Pill,
    Screen,
    SectionTitle,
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
import { radius, space, usePalette } from '@/theme';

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
            {tab === 'cabang'
                ? list.data?.churches.map((church) => (
                      <ChurchCard
                          key={church.id}
                          church={church}
                          canBrand={list.data.canBrand}
                      />
                  ))
                : list.data?.roles.map((role) => (
                      <RoleCard key={role.name} role={role} />
                  ))}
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
                        width: 64,
                        height: 64,
                        borderRadius: radius.field,
                        backgroundColor: c.fill,
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                    }}
                >
                    {church.logoUrl ? (
                        <Image
                            source={church.logoUrl}
                            style={{ width: 56, height: 56 }}
                            contentFit="contain"
                        />
                    ) : null}
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                    <Heading size={18}>{church.name}</Heading>
                    <Body muted size={13}>
                        {church.usersCount} pengguna
                        {church.whatsapp ? ` · WA ${church.whatsapp}` : ''}
                    </Body>
                    {!church.isActive ? (
                        <Pill tone="muted">Nonaktif</Pill>
                    ) : null}
                </View>
            </View>
            {church.address ? <Body size={13}>{church.address}</Body> : null}
            {canBrand ? (
                <>
                    <SectionTitle>Logo & ikon tab</SectionTitle>
                    <Actions>
                        <Button
                            size="sm"
                            icon="image-outline"
                            title={
                                church.logoUrl ? 'Ganti logo' : 'Pasang logo'
                            }
                            loading={busy === 'logo'}
                            onPress={() => void pick('logo')}
                        />
                        <Button
                            size="sm"
                            variant="outline"
                            icon="apps-outline"
                            title={
                                church.faviconUrl
                                    ? 'Ganti ikon tab'
                                    : 'Pasang ikon tab'
                            }
                            loading={busy === 'favicon'}
                            onPress={() => void pick('favicon')}
                        />
                        {church.logoUrl ? (
                            <Button
                                size="sm"
                                variant="danger"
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
                            <Button
                                size="sm"
                                variant="danger"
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
                    </Actions>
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
                    <Body muted size={12}>
                        Logo PNG transparan paling bagus. Ikon tab dipotong
                        persegi.
                    </Body>
                </>
            ) : null}
            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
        </Panel>
    );
}

function RoleCard({ role }: { role: Role }) {
    const [open, setOpen] = useState(false);
    const all = role.permissions.includes('*');

    return (
        <Panel onPress={() => setOpen((o) => !o)}>
            <View
                style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <Heading size={17}>{role.label}</Heading>
                <Pill tone={all ? 'flame' : 'muted'}>
                    {all ? 'Semua akses' : `${role.permissions.length} izin`}
                </Pill>
            </View>
            {open && !all ? (
                <View
                    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}
                >
                    {role.permissions.length === 0 ? (
                        <Body muted size={13}>
                            Belum ada izin.
                        </Body>
                    ) : (
                        role.permissions.map((p) => (
                            <Pill key={p} tone="sky">
                                {p}
                            </Pill>
                        ))
                    )}
                </View>
            ) : null}
        </Panel>
    );
}
