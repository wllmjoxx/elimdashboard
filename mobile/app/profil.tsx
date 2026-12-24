import Ionicons from '@expo/vector-icons/Ionicons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Alert, Pressable, Switch, Text, View } from 'react-native';

import {
    Body,
    Button,
    ErrorState,
    Field,
    Heading,
    Label,
    Loading,
    Notice,
    Panel,
    Screen,
    Segmented,
} from '@/components/ui';
import { api, ApiError, authHeaders } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { Option, Profile } from '@/lib/types';
import { space, usePalette } from '@/theme';

interface ProfileResponse {
    profile: Profile;
    options: { genders: Option[] };
    photoRules: { maxMb: number; minSize: number };
    message?: string;
}

/**
 * The member's own profile (PRD 4.5). Membership data stays with Admin.
 */
export default function ProfileScreen() {
    const c = usePalette();
    const { refresh } = useSession();
    const queryClient = useQueryClient();
    const query = useQuery({
        queryKey: ['profile'],
        queryFn: () => api<ProfileResponse>('/profile'),
    });
    const [values, setValues] = useState({
        name: '',
        nickname: '',
        phone: '',
        birth_date: '',
        gender: '',
        address: '',
    });
    const [privacy, setPrivacy] = useState({
        show_birthday: false,
        show_phone: false,
    });
    const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(
        null,
    );

    useEffect(() => {
        const profile = query.data?.profile;

        if (profile) {
            setValues({
                name: profile.name,
                nickname: profile.nickname ?? '',
                phone: profile.phone ?? '',
                birth_date: profile.birthDate ?? '',
                gender: profile.gender ?? '',
                address: profile.address ?? '',
            });
            setPrivacy(profile.privacy);
        }
    }, [query.data?.profile]);

    const save = useMutation({
        mutationFn: async () => {
            const form = new FormData();
            Object.entries(values).forEach(([key, value]) =>
                form.append(key, value),
            );
            form.append('show_birthday', privacy.show_birthday ? '1' : '0');
            form.append('show_phone', privacy.show_phone ? '1' : '0');

            if (photo) {
                form.append('photo', {
                    uri: photo.uri,
                    name: photo.fileName ?? 'foto.jpg',
                    type: photo.mimeType ?? 'image/jpeg',
                } as unknown as Blob);
            }

            return api<ProfileResponse>('/profile', {
                method: 'POST',
                body: form,
            });
        },
        onSuccess: (data) => {
            queryClient.setQueryData(['profile'], data);
            setPhoto(null);
            void refresh();
        },
    });

    const deletion = useMutation({
        mutationFn: (cancel: boolean) =>
            api<{ message: string }>('/profile/deletion', {
                method: cancel ? 'DELETE' : 'POST',
            }),
        onSuccess: () => void query.refetch(),
    });

    const pick = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            setPhoto(result.assets[0]);
        }
    };

    if (query.isPending) return <Loading />;
    if (!query.data)
        return (
            <Screen>
                <ErrorState
                    error={query.error}
                    onRetry={() => void query.refetch()}
                />
            </Screen>
        );

    const profile = query.data.profile;
    const error = save.error instanceof ApiError ? save.error : null;
    const set = (key: keyof typeof values) => (text: string) =>
        setValues((current) => ({ ...current, [key]: text }));
    const photoSource = photo
        ? { uri: photo.uri }
        : profile.photoUrl
          ? { uri: profile.photoUrl, headers: authHeaders() }
          : null;

    return (
        <Screen>
            {save.isSuccess ? (
                <Notice tone="success">Profil tersimpan.</Notice>
            ) : null}
            <Panel style={{ alignItems: 'center', gap: space.sm }}>
                <View
                    style={{
                        width: 96,
                        height: 96,
                        borderRadius: 48,
                        overflow: 'hidden',
                        backgroundColor: c.fill,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    {photoSource ? (
                        <Image
                            source={photoSource}
                            style={{ width: 96, height: 96 }}
                            contentFit="cover"
                        />
                    ) : (
                        <Ionicons name="person" size={44} color={c.muted} />
                    )}
                </View>
                <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    onPress={() => void pick()}
                >
                    <Body size={17}>
                        <Text style={{ color: c.flame }}>Ganti foto</Text>
                    </Body>
                </Pressable>
                <Body muted size={13}>
                    JPG/PNG/WebP, maks. {query.data.photoRules.maxMb} MB, min.{' '}
                    {query.data.photoRules.minSize} px.
                </Body>
            </Panel>
            {error?.field('photo') ? (
                <Notice tone="error">{error.field('photo')}</Notice>
            ) : null}

            <Field
                label="Nama lengkap"
                value={values.name}
                onChangeText={set('name')}
                error={error?.field('name')}
            />
            <Field
                label="Nama panggilan"
                value={values.nickname}
                onChangeText={set('nickname')}
                error={error?.field('nickname')}
            />
            <Field
                label="Nomor HP/WA"
                value={values.phone}
                onChangeText={set('phone')}
                keyboardType="phone-pad"
                error={error?.field('phone')}
            />
            <Field
                label="Tanggal lahir (TTTT-BB-HH)"
                value={values.birth_date}
                onChangeText={set('birth_date')}
                placeholder="1990-05-17"
                error={error?.field('birth_date')}
            />
            <View style={{ gap: space.sm }}>
                <View style={{ marginLeft: space.lg }}>
                    <Label color={c.muted}>Jenis kelamin</Label>
                </View>
                <Segmented
                    options={query.data.options.genders}
                    value={values.gender}
                    onChange={set('gender')}
                />
            </View>
            <Field
                label="Alamat"
                value={values.address}
                onChangeText={set('address')}
                multiline
                error={error?.field('address')}
            />

            <Panel>
                <Label color={c.gold}>Privasi</Label>
                <Toggle
                    label="Tampilkan ulang tahun ke jemaat lain"
                    value={privacy.show_birthday}
                    onChange={(value) =>
                        setPrivacy({ ...privacy, show_birthday: value })
                    }
                />
                <Toggle
                    label="Tampilkan nomor HP ke jemaat lain"
                    value={privacy.show_phone}
                    onChange={(value) =>
                        setPrivacy({ ...privacy, show_phone: value })
                    }
                />
            </Panel>

            <Button
                title="Simpan profil"
                onPress={() => save.mutate()}
                loading={save.isPending}
            />

            <Panel>
                <Label color={c.gold}>Keanggotaan (diisi Admin)</Label>
                <Body>
                    {profile.membershipLabel}
                    {profile.baptized ? ' · Sudah dibaptis' : ''}
                </Body>
                <Body muted>
                    {profile.email} · {profile.church}
                </Body>
            </Panel>

            <Heading size={18}>Hapus akun</Heading>
            {profile.deletionRequestedAt ? (
                <>
                    <Notice>
                        Permintaan penghapusan akun sedang ditinjau Admin.
                    </Notice>
                    <Button
                        title="Batalkan permintaan"
                        variant="outline"
                        onPress={() => deletion.mutate(true)}
                        loading={deletion.isPending}
                    />
                </>
            ) : (
                <Button
                    title="Minta hapus akun"
                    variant="danger"
                    loading={deletion.isPending}
                    onPress={() =>
                        Alert.alert(
                            'Hapus akun',
                            'Admin akan meninjau dan menghapus akun beserta data Anda. Lanjutkan?',
                            [
                                { text: 'Batal', style: 'cancel' },
                                {
                                    text: 'Kirim permintaan',
                                    style: 'destructive',
                                    onPress: () => deletion.mutate(false),
                                },
                            ],
                        )
                    }
                />
            )}
        </Screen>
    );
}

function Toggle({
    label,
    value,
    onChange,
}: {
    label: string;
    value: boolean;
    onChange: (value: boolean) => void;
}) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
            }}
        >
            <View style={{ flex: 1 }}>
                <Body size={14}>{label}</Body>
            </View>
            <Switch
                value={value}
                onValueChange={onChange}
                trackColor={{ true: '#34c759', false: c.fill }}
                thumbColor="#ffffff"
                {...{ activeThumbColor: '#ffffff' }}
            />
        </View>
    );
}
