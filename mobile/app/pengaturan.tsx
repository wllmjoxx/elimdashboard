import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert, View } from 'react-native';

import {
    Avatar,
    Band,
    Body,
    Button,
    Heading,
    Label,
    MenuItem,
    MenuList,
    Panel,
    Screen,
} from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useMode } from '@/lib/mode';
import { useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { space } from '@/theme';

/**
 * Pengaturan, opened from the gear at the top of the app (not a tab):
 * account, which side of the app is open, notifications and church info.
 */
export default function SettingsScreen() {
    const { user, signOut } = useSession();
    const { mode, open } = useMode();
    const home = useServiceHome();
    const serves = (home.data?.portals ?? []).some(
        (p) => p.key === 'pelayanan',
    );
    const staf = mode === 'staf';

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
                <Band>
                    <Label>Akun jemaat</Label>
                    <Heading size={24}>Masuk ke GGP Elim</Heading>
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
                </Band>
            )}

            <MenuList title="Akses">
                <MenuItem
                    icon="swap-horizontal-outline"
                    title={staf ? 'Ganti ke Jemaat' : 'Ganti ke Staf'}
                    detail={
                        staf
                            ? 'Tampilan seperti website gereja'
                            : 'Dasbor admin, perlu akun staf'
                    }
                    tone={staf ? 'flame' : 'iris'}
                    last={!serves}
                    onPress={() => void open(staf ? 'jemaat' : 'staf')}
                />
                {serves ? (
                    <MenuItem
                        icon="people-circle-outline"
                        title="Pelayanan saya"
                        detail="Jadwal tugas, absen dan izin"
                        tone="success"
                        last
                        onPress={() => router.push('/pelayan')}
                    />
                ) : null}
            </MenuList>

            {user ? (
                <MenuList title="Akun">
                    <MenuItem
                        icon="person-outline"
                        title="Profil saya"
                        tone="sky"
                        onPress={() => router.push('/profil')}
                    />
                    <MenuItem
                        icon="heart-outline"
                        title="Riwayat doa"
                        tone="iris"
                        last
                        onPress={() => router.push('/riwayat-doa')}
                    />
                </MenuList>
            ) : null}

            <MenuList title="Aplikasi">
                <MenuItem
                    icon="notifications-outline"
                    title="Notifikasi"
                    detail="Pilih kabar yang ingin diterima"
                    onPress={() => router.push('/notifikasi')}
                />
                {user?.isStaff ? (
                    <MenuItem
                        icon="desktop-outline"
                        title="Panel web"
                        detail="Untuk menu yang belum ada di aplikasi"
                        tone="sky"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/dashboard`,
                            )
                        }
                    />
                ) : null}
                <MenuItem
                    icon="information-circle-outline"
                    title="Tentang GGP Elim"
                    tone="success"
                    onPress={() => router.push('/halaman/about')}
                />
                <MenuItem
                    icon="call-outline"
                    title="Kontak"
                    tone="gold"
                    onPress={() => router.push('/halaman/contact')}
                />
                <MenuItem
                    icon="shield-checkmark-outline"
                    title="Kebijakan privasi"
                    tone="sky"
                    last
                    onPress={() => router.push('/halaman/privacy')}
                />
            </MenuList>

            {user ? (
                <MenuList>
                    <MenuItem
                        icon="log-out-outline"
                        title="Keluar"
                        danger
                        last
                        onPress={() =>
                            Alert.alert('Keluar', 'Keluar dari akun ini?', [
                                { text: 'Batal', style: 'cancel' },
                                {
                                    text: 'Keluar',
                                    style: 'destructive',
                                    onPress: () => {
                                        void signOut();

                                        if (staf) {
                                            void open('jemaat');
                                        }
                                    },
                                },
                            ])
                        }
                    />
                </MenuList>
            ) : null}
        </Screen>
    );
}
