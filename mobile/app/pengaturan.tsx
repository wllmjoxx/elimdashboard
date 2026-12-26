import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { Alert } from '@/lib/alert';
import { Sheet } from '@/components/sheet';
import {
    Avatar,
    Body,
    Button,
    Heading,
    MenuItem,
    MenuList,
    Panel,
    Screen,
} from '@/components/ui';
import { API_URL } from '@/lib/api';
import {
    type AppearanceChoice,
    chooseAppearance,
    useAppearanceChoice,
} from '@/lib/appearance';
import { useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { setSound, useSound } from '@/lib/sound';
import { space, usePalette } from '@/theme';

const looks: Record<
    AppearanceChoice,
    { label: string; icon: keyof typeof Ionicons.glyphMap }
> = {
    auto: {
        label: 'Otomatis',
        icon: 'phone-portrait-outline',
    },
    light: { label: 'Terang', icon: 'sunny-outline' },
    dark: { label: 'Gelap', icon: 'moon-outline' },
};

/**
 * Akun, opened from the person button at the top of every page: profile,
 * notification choices and church info.
 */
export default function SettingsScreen() {
    const { user, signOut } = useSession();
    const home = useServiceHome();
    const appearance = useAppearanceChoice();
    const sound = useSound();
    const [choosing, setChoosing] = useState(false);
    const c = usePalette();
    const serves = home.data?.portals.some((p) => p.key === 'pelayanan');

    const leave = () =>
        Alert.alert('Keluar', 'Keluar dari akun ini?', [
            { text: 'Batal', style: 'cancel' },
            {
                text: 'Keluar',
                style: 'destructive',
                onPress: () => void signOut().then(() => router.replace('/')),
            },
        ]);

    return (
        <Screen>
            {user ? (
                <Panel
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                    }}
                    onPress={() => router.push('/profil')}
                >
                    <Avatar name={user.name} size={52} />
                    <View style={{ flex: 1, gap: 2 }}>
                        <Heading size={18}>{user.name}</Heading>
                        <Body muted size={14}>
                            {user.roles.map((role) => role.label).join(' · ') ||
                                'Jemaat'}
                            {user.church ? ` · ${user.church.name}` : ''}
                        </Body>
                    </View>
                </Panel>
            ) : (
                <Panel style={{ gap: space.md }}>
                    <Heading size={22}>Masuk ke GGP Elim</Heading>
                    <Body muted>
                        Lihat riwayat doa, ubah profil, dan terima kabar dari
                        gereja.
                    </Body>
                    <Button
                        title="Masuk"
                        onPress={() => router.push('/masuk')}
                    />
                    <Button
                        title="Daftar akun"
                        variant="outline"
                        onPress={() => router.push('/daftar')}
                    />
                </Panel>
            )}

            {user ? (
                <MenuList title="Akun">
                    <MenuItem
                        icon="person-outline"
                        title="Profil saya"
                        onPress={() => router.push('/profil')}
                    />
                    {serves ? (
                        <MenuItem
                            icon="id-card-outline"
                            title="Profil pelayan"
                            onPress={() => router.push('/profil-pelayan')}
                        />
                    ) : null}
                    <MenuItem
                        icon="heart-outline"
                        title="Riwayat doa"
                        onPress={() => router.push('/riwayat-doa')}
                    />
                </MenuList>
            ) : null}

            <MenuList title="Aplikasi">
                <MenuItem
                    icon="notifications-outline"
                    title="Notifikasi"
                    onPress={() => router.push('/notifikasi')}
                />
                <MenuItem
                    icon={
                        sound ? 'volume-medium-outline' : 'volume-mute-outline'
                    }
                    title="Suara notifikasi"
                    value={sound ? 'Aktif' : 'Mati'}
                    chevron={false}
                    onPress={() => setSound(!sound)}
                />
                <MenuItem
                    icon="contrast-outline"
                    title="Tampilan"
                    value={looks[appearance].label}
                    onPress={() => setChoosing(true)}
                />
                <MenuItem
                    icon="information-circle-outline"
                    title="Tentang GGP Elim"
                    onPress={() => router.push('/halaman/about')}
                />
                <MenuItem
                    icon="call-outline"
                    title="Kontak"
                    onPress={() => router.push('/halaman/contact')}
                />
                <MenuItem
                    icon="shield-checkmark-outline"
                    title="Kebijakan privasi"
                    onPress={() => router.push('/halaman/privacy')}
                />
            </MenuList>

            <View style={{ flexDirection: 'row', gap: space.md }}>
                <View style={{ flex: 1 }}>
                    <Button
                        title="Buka website"
                        icon="globe-outline"
                        variant="outline"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(API_URL)
                        }
                    />
                </View>
                {user ? (
                    <View style={{ flex: 1 }}>
                        <Button
                            title="Keluar"
                            icon="log-out-outline"
                            variant="danger"
                            onPress={leave}
                        />
                    </View>
                ) : null}
            </View>
            <Sheet
                open={choosing}
                onClose={() => setChoosing(false)}
                title="Tampilan"
            >
                <MenuList>
                    {(Object.keys(looks) as AppearanceChoice[]).map((key) => (
                        <MenuItem
                            key={key}
                            icon={looks[key].icon}
                            title={looks[key].label}
                            chevron={false}
                            accessory={
                                appearance === key ? (
                                    <Ionicons
                                        name="checkmark-circle"
                                        size={24}
                                        color={c.flame}
                                    />
                                ) : undefined
                            }
                            onPress={() => {
                                chooseAppearance(key);
                                setChoosing(false);
                            }}
                        />
                    ))}
                </MenuList>
            </Sheet>
        </Screen>
    );
}
