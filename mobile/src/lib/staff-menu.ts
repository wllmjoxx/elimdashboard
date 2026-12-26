import type Ionicons from '@expo/vector-icons/Ionicons';

import type { User } from './types';

/** The admin menu's big groups on the website, one tab each in Staf mode. */
export type StaffGroup = 'konten' | 'pelayanan' | 'administrasi';

export type StaffTile = {
    key: string;
    group: StaffGroup;
    title: string;
    hint: string;
    icon: keyof typeof Ionicons.glyphMap;
    href: string;
    tone: 'flame' | 'sky' | 'iris' | 'success' | 'gold';
};

/** Every admin screen in the app, with the right it needs. */
export function staffTiles(user: User | null): StaffTile[] {
    const can = user?.can;
    const all: (StaffTile & { allowed: boolean })[] = [
        // Konten
        {
            key: 'renungan',
            group: 'konten',
            title: 'Renungan',
            hint: 'Tulis & terbitkan',
            icon: 'book-outline',
            href: '/kelola/renungan',
            tone: 'sky',
            allowed: !!can?.manageDevotionals,
        },
        {
            key: 'pengumuman',
            group: 'konten',
            title: 'Pengumuman',
            hint: 'Kabar terbaru',
            icon: 'megaphone-outline',
            href: '/kelola/pengumuman',
            tone: 'gold',
            allowed: !!can?.manageAnnouncements,
        },
        {
            key: 'kegiatan',
            group: 'konten',
            title: 'Kegiatan',
            hint: 'Acara gereja',
            icon: 'calendar-outline',
            href: '/kelola/kegiatan',
            tone: 'success',
            allowed: !!can?.manageEvents,
        },
        {
            key: 'galeri',
            group: 'konten',
            title: 'Galeri',
            hint: 'Album & foto',
            icon: 'images-outline',
            href: '/kelola/galeri',
            tone: 'iris',
            allowed: !!can?.manageGallery,
        },
        {
            key: 'kesaksian',
            group: 'konten',
            title: 'Kesaksian',
            hint: 'Tinjau kiriman',
            icon: 'chatbubble-ellipses-outline',
            href: '/kelola/kesaksian',
            tone: 'flame',
            allowed: !!can?.moderateTestimonies,
        },
        {
            key: 'landing',
            group: 'konten',
            title: 'Landing page',
            hint: 'Tampilan beranda web',
            icon: 'globe-outline',
            href: '/kelola/landing',
            tone: 'sky',
            allowed: !!can?.manageLanding,
        },
        // Pelayanan
        {
            key: 'tim',
            group: 'pelayanan',
            title: 'Tim & bidang',
            hint: 'Jadwal, kehadiran, anggota',
            icon: 'people-circle-outline',
            href: '/kelola/tim',
            tone: 'success',
            allowed: !!can?.manageTeams,
        },
        {
            key: 'doa',
            group: 'pelayanan',
            title: 'Pokok doa',
            hint: 'Permohonan jemaat',
            icon: 'heart-outline',
            href: '/kelola/doa',
            tone: 'flame',
            allowed: !!can?.managePrayers,
        },
        {
            key: 'lokasi',
            group: 'pelayanan',
            title: 'Lokasi absen',
            hint: 'Titik dan WiFi gereja',
            icon: 'location-outline',
            href: '/kelola/lokasi-absen',
            tone: 'gold',
            allowed: !!can?.manageSites,
        },
        // Administrasi
        {
            key: 'jemaat',
            group: 'administrasi',
            title: 'Pengguna',
            hint: 'Pendaftar & data',
            icon: 'people-outline',
            href: '/kelola/jemaat',
            tone: 'gold',
            allowed: !!can?.manageMembers,
        },
        {
            key: 'cabang',
            group: 'administrasi',
            title: 'Cabang & akses',
            hint: 'Logo & hak akses',
            icon: 'business-outline',
            href: '/kelola/cabang',
            tone: 'iris',
            allowed: !!can?.viewCore,
        },
    ];

    return all.filter((tile) => tile.allowed);
}
