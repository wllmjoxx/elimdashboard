import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Alert } from 'react-native';

import {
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

            <MenuList title="Akun">
                {portals.length > 1 ? (
                    <MenuItem
                        icon="swap-horizontal-outline"
                        title="Ganti akses"
                        detail="Jemaat, Pelayanan, atau Staf"
                        onPress={() => router.push('/akses')}
                    />
                ) : null}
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

            {user.can.manageDevotionals ||
            user.can.manageEvents ||
            user.can.manageAnnouncements ||
            user.can.moderateTestimonies ||
            user.can.manageGallery ? (
                <MenuList title="Kelola konten">
                    {[
                        user.can.manageDevotionals && {
                            icon: 'book-outline' as const,
                            title: 'Renungan',
                            href: '/kelola/renungan',
                            tone: 'flame' as const,
                        },
                        user.can.manageEvents && {
                            icon: 'calendar-outline' as const,
                            title: 'Kegiatan',
                            href: '/kelola/kegiatan',
                            tone: 'sky' as const,
                        },
                        user.can.manageAnnouncements && {
                            icon: 'megaphone-outline' as const,
                            title: 'Pengumuman',
                            href: '/kelola/pengumuman',
                            tone: 'gold' as const,
                        },
                        user.can.moderateTestimonies && {
                            icon: 'chatbubble-ellipses-outline' as const,
                            title: 'Kesaksian',
                            href: '/kelola/kesaksian',
                            tone: 'iris' as const,
                        },
                        user.can.manageGallery && {
                            icon: 'images-outline' as const,
                            title: 'Galeri',
                            href: '/kelola/galeri',
                            tone: 'success' as const,
                        },
                    ]
                        .filter((item) => item !== false)
                        .map((item, index, items) => (
                            <MenuItem
                                key={item.href}
                                icon={item.icon}
                                title={item.title}
                                tone={item.tone}
                                last={index === items.length - 1}
                                onPress={() => router.push(item.href as never)}
                            />
                        ))}
                </MenuList>
            ) : null}

            {user.isStaff ? (
                <MenuList title="Pelayanan">
                    {user.can.viewPrayers ? (
                        <MenuItem
                            icon="book-outline"
                            title="Doa mingguan"
                            detail="Tim Doa"
                            tone="gold"
                            onPress={() => router.push('/pelayanan/doa')}
                        />
                    ) : null}
                    {user.can.approveMembers ? (
                        <MenuItem
                            icon="people-outline"
                            title="Pendaftaran jemaat"
                            tone="success"
                            onPress={() =>
                                router.push('/pelayanan/pendaftaran')
                            }
                        />
                    ) : null}
                    <MenuItem
                        icon="grid-outline"
                        title="Panel admin"
                        detail="Dibuka di browser"
                        tone="sky"
                        last
                        onPress={() =>
                            void WebBrowser.openBrowserAsync(
                                `${API_URL}/dashboard`,
                            )
                        }
                    />
                </MenuList>
            ) : null}

            <Links />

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
                                onPress: () => void signOut(),
                            },
                        ])
                    }
                />
            </MenuList>
        </Screen>
    );
}

function Links() {
    return (
        <MenuList title="Lainnya">
            <MenuItem
                icon="notifications-outline"
                title="Pengaturan notifikasi"
                onPress={() => router.push('/notifikasi')}
            />
            <MenuItem
                icon="images-outline"
                title="Galeri"
                tone="sky"
                onPress={() => router.push('/galeri')}
            />
            <MenuItem
                icon="chatbubble-ellipses-outline"
                title="Kesaksian"
                tone="iris"
                onPress={() => router.push('/kesaksian')}
            />
            <MenuItem
                icon="time-outline"
                title="Jadwal ibadah"
                tone="gold"
                onPress={() => router.push('/halaman/schedule')}
            />
            <MenuItem
                icon="call-outline"
                title="Kontak"
                tone="success"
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
    );
}
