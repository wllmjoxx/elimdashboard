import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import {
    Band,
    Body,
    Button,
    Heading,
    Label,
    Panel,
    Screen,
} from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { usePalette } from '@/theme';

export default function AccountScreen() {
    const c = usePalette();
    const { user, signOut } = useSession();
    const home = useServiceHome();
    const portals = home.data?.portals ?? [];

    if (!user) {
        return (
            <Screen>
                <Band>
                    <Label>Akun jemaat</Label>
                    <Heading color={c.bandText}>Masuk ke GGP Elim</Heading>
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
                <Links />
            </Screen>
        );
    }

    return (
        <Screen>
            <Panel>
                <Label>
                    {user.roles.map((role) => role.label).join(' · ') ||
                        'Jemaat'}
                </Label>
                <Heading size={22}>{user.name}</Heading>
                <Body muted>
                    {user.email}
                    {user.church ? ` · ${user.church.name}` : ''}
                </Body>
            </Panel>

            {portals.length > 1 ? (
                <Button
                    title="Ganti akses (Jemaat / Pelayanan / Staf)"
                    onPress={() => router.push('/akses')}
                />
            ) : null}
            <Button
                title="Profil saya"
                variant="outline"
                onPress={() => router.push('/profil')}
            />
            <Button
                title="Riwayat doa"
                variant="outline"
                onPress={() => router.push('/riwayat-doa')}
            />

            {user.isStaff ? (
                <Panel>
                    <Label color={c.gold}>Pelayanan</Label>
                    {user.can.viewPrayers ? (
                        <Button
                            title="Doa mingguan (Tim Doa)"
                            onPress={() => router.push('/pelayanan/doa')}
                        />
                    ) : null}
                    {user.can.approveMembers ? (
                        <Button
                            title="Pendaftaran jemaat"
                            onPress={() =>
                                router.push('/pelayanan/pendaftaran')
                            }
                        />
                    ) : null}
                    <Button
                        title="Buka panel admin (web)"
                        variant="outline"
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/dashboard`,
                            )
                        }
                    />
                </Panel>
            ) : null}

            <Links />

            <Button
                title="Keluar"
                variant="danger"
                onPress={() =>
                    Alert.alert('Keluar', 'Keluar dari akun ini?', [
                        { text: 'Batal', style: 'cancel' },
                        {
                            text: 'Keluar',
                            style: 'destructive',
                            onPress: () => void signOut(),
                        },
                    ])
                }
            />
        </Screen>
    );
}

function Links() {
    return (
        <>
            <Button
                title="Pengaturan notifikasi"
                variant="outline"
                onPress={() => router.push('/notifikasi')}
            />
            <Button
                title="Galeri"
                variant="outline"
                onPress={() => router.push('/galeri')}
            />
            <Button
                title="Kesaksian"
                variant="outline"
                onPress={() => router.push('/kesaksian')}
            />
            <Button
                title="Jadwal ibadah"
                variant="outline"
                onPress={() => router.push('/halaman/schedule')}
            />
            <Button
                title="Kontak"
                variant="outline"
                onPress={() => router.push('/halaman/contact')}
            />
            <Button
                title="Kebijakan privasi"
                variant="outline"
                onPress={() => router.push('/halaman/privacy')}
            />
        </>
    );
}
