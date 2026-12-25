/** App screens in words, by their place in the app. */
const screens: Record<string, string> = {
    '/': 'Beranda',
    '/renungan': 'Renungan',
    '/renungan/[slug]': 'Baca renungan',
    '/kegiatan': 'Kegiatan',
    '/kegiatan/[slug]': 'Detail kegiatan',
    '/pengumuman': 'Pengumuman',
    '/pengumuman/[slug]': 'Detail pengumuman',
    '/doa': 'Pokok doa',
    '/riwayat-doa': 'Riwayat doa',
    '/galeri': 'Galeri',
    '/galeri/[slug]': 'Album galeri',
    '/kesaksian': 'Kesaksian',
    '/halaman/[page]': 'Tentang dan kontak',
    '/masuk': 'Masuk',
    '/daftar': 'Daftar akun',
    '/akses': 'Pilih akses',
    '/pengaturan': 'Akun',
    '/profil': 'Profil saya',
    '/notifikasi': 'Atur notifikasi',
    '/pelayan': 'Beranda pelayanan',
    '/pelayan/jadwal': 'Jadwal saya',
    '/pelayan/absen': 'Absen',
    '/profil-pelayan': 'Profil pelayan',
    '/riwayat-pelayanan': 'Riwayat pelayanan',
    '/tim/[id]': 'Halaman tim',
    '/jadwal-tim/[id]': 'Jadwal tim',
    '/staf': 'Dasbor staf',
};

/** Pages behind the sign-in that are not a sidebar item themselves. */
const pages: Record<string, string> = {
    '/dashboard': 'Dasbor',
    '/akses': 'Pilih akses',
    '/doa/riwayat': 'Riwayat doa',
    '/profil': 'Profil saya',
    '/pelayanan': 'Beranda pelayanan',
    '/pelayanan/absen': 'Absen',
    '/pelayanan/dasbor': 'Dasbor pimpinan',
    '/pelayanan/jadwal': 'Jadwal saya',
    '/pelayanan/jadwal/izin': 'Izin pelayanan',
    '/pelayanan/jadwal/tukar': 'Tukar jadwal',
    '/pelayanan/profil': 'Profil pelayan',
    '/pelayanan/tim/{team}': 'Halaman tim',
    '/pelayanan/tim/{team}/absensi': 'Absensi tim',
    '/pelayanan/tim/{team}/izin': 'Izin tim',
    '/pelayanan/tim/{team}/jadwal': 'Jadwal tim',
    '/pelayanan/tim/{team}/kpi': 'Laporan KPI tim',
    '/settings': 'Pengaturan akun',
    '/settings/profile': 'Pengaturan profil',
    '/settings/security': 'Keamanan akun',
    '/settings/appearance': 'Tampilan',
    '/two-factor-challenge': 'Verifikasi dua langkah',
};

const sentence = (path: string) =>
    path
        .split('/')
        .filter((part) => part && !/^[[{]/.test(part))
        .join(' ')
        .replaceAll('-', ' ')
        .replace(/^./, (first) => first.toUpperCase());

/** "/admin/members/{user}" and "app:/kegiatan" as words. */
export function pageName(
    page: string,
    title: string | null,
    menu: { title: string; href: string }[],
): string {
    if (page.startsWith('app:')) {
        const path = page.slice(4).replace(/(.)\/(index)?$/, '$1') || '/';

        // "/kelola/jadwal/[team]" as "Kelola jadwal".
        return screens[path] ?? sentence(path);
    }

    if (title) {
        return title;
    }

    if (pages[page]) {
        return pages[page];
    }

    // The longest sidebar item this page belongs to.
    const item = menu
        .filter(({ href }) => page === href || page.startsWith(`${href}/`))
        .sort((a, b) => b.href.length - a.href.length)[0];

    if (!item) {
        return sentence(page) || 'Beranda';
    }

    const rest = page.slice(item.href.length);
    const what =
        rest.endsWith('/create') || rest.endsWith('/baru')
            ? 'tambah'
            : rest.endsWith('/edit') || rest.endsWith('/ubah')
              ? 'ubah'
              : /^\/[[{]/.test(rest)
                ? 'detail'
                : sentence(rest).toLowerCase();

    return what ? `${item.title}: ${what}` : item.title;
}

/** Model codes as phones report them, with the maker people know. */
const makers: [RegExp, string][] = [
    [/^(SM|GT|SC)-/i, 'Samsung'],
    [/^(M?\d{4}[A-Z0-9]{4,}|Mi |Redmi|POCO)/i, 'Xiaomi'],
    [/^(CPH|P[A-Z]{3}\d)/i, 'OPPO'],
    [/^V\d{4}/i, 'vivo'],
    [/^RMX/i, 'realme'],
    [/^Pixel/i, 'Google'],
    [/^(XT\d|moto)/i, 'Motorola'],
];

export function modelName(model: string): string {
    const maker = makers.find(([code]) => code.test(model))?.[1];

    return maker && !model.toLowerCase().startsWith(maker.toLowerCase())
        ? `${maker} ${model}`
        : model;
}

const sites: Record<string, string> = {
    Google: 'google.com',
    Bing: 'bing.com',
    Instagram: 'instagram.com',
    Facebook: 'facebook.com',
    YouTube: 'youtube.com',
    WhatsApp: 'whatsapp.com',
    TikTok: 'tiktok.com',
    X: 'x.com',
    DuckDuckGo: 'duckduckgo.com',
    Yahoo: 'yahoo.com',
};

/** This site itself when opened directly, else the site that led here. */
export function sourceName(source: string): string {
    if (source === 'Langsung') {
        return window.location.hostname;
    }

    return source === 'Aplikasi HP'
        ? source
        : `Redirect - ${sites[source] ?? source}`;
}
