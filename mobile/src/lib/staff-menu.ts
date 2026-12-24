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
    tone: 'flameSoft' | 'skySoft' | 'irisSoft' | 'successSoft' | 'goldSoft';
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
            tone: 'skySoft',
            allowed: !!can?.manageDevotionals,
        },
        {
            key: 'pengumuman',
            group: 'konten',
            title: 'Pengumuman',
            hint: 'Kabar terbaru',
            icon: 'megaphone-outline',
            href: '/kelola/pengumuman',
            tone: 'goldSoft',
            allowed: !!can?.manageAnnouncements,
        },
        {
            key: 'kegiatan',
            group: 'konten',
            title: 'Kegiatan',
            hint: 'Acara gereja',
            icon: 'calendar-outline',
            href: '/kelola/kegiatan',
            tone: 'successSoft',
            allowed: !!can?.manageEvents,
        },
        {
            key: 'galeri',
            group: 'konten',
            title: 'Galeri',
            hint: 'Album & foto',
            icon: 'images-outline',
            href: '/kelola/galeri',
            tone: 'irisSoft',
            allowed: !!can?.manageGallery,
        },
        {
            key: 'kesaksian',
            group: 'konten',
            title: 'Kesaksian',
            hint: 'Cek kiriman',
            icon: 'chatbubble-ellipses-outline',
            href: '/kelola/kesaksian',
            tone: 'flameSoft',
            allowed: !!can?.moderateTestimonies,
        },
        {
            key: 'landing',
            group: 'konten',
            title: 'Landing page',
            hint: 'Tampilan beranda web',
            icon: 'globe-outline',
            href: '/kelola/landing',
            tone: 'skySoft',
            allowed: !!can?.manageLanding,
        },
        // Pelayanan
        {
            key: 'tim',
            group: 'pelayanan',
            title: 'Tim & bidang',
            hint: 'Jadwal, absensi, anggota',
            icon: 'people-circle-outline',
            href: '/kelola/tim',
            tone: 'successSoft',
            allowed: !!can?.manageTeams,
        },
        {
            key: 'doa',
            group: 'pelayanan',
            title: 'Pokok doa',
            hint: 'Permohonan jemaat',
            icon: 'heart-outline',
            href: '/kelola/doa',
            tone: 'flameSoft',
            allowed: !!can?.managePrayers,
        },
        {
            key: 'lokasi',
            group: 'pelayanan',
            title: 'Lokasi absen',
            hint: 'Titik & jaringan Wi-Fi',
            icon: 'location-outline',
            href: '/kelola/lokasi-absen',
            tone: 'goldSoft',
            allowed: !!can?.manageSites,
        },
        // Administrasi
        {
            key: 'jemaat',
            group: 'administrasi',
            title: 'Jemaat',
            hint: 'Pendaftar & data',
            icon: 'people-outline',
            href: '/kelola/jemaat',
            tone: 'goldSoft',
            allowed: !!can?.manageMembers,
        },
        {
            key: 'cabang',
            group: 'administrasi',
            title: 'Cabang & akses',
            hint: 'Logo & hak akses',
            icon: 'business-outline',
            href: '/kelola/cabang',
            tone: 'irisSoft',
            allowed: !!can?.viewCore,
        },
    ];

    return all.filter((tile) => tile.allowed);
}
