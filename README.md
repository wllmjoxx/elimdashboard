# Website GGP Elim

Rumah digital GGP Elim (Rumah Kasih Karunia): landing page publik, akun jemaat,
form doa mingguan, kesaksian anonim, renungan, galeri, dan panel admin.
Dibangun bertahap sesuai PRD (Tahap 1–5).

**Stack:** Laravel 13 · Inertia 3 + React 19 + TypeScript · Tailwind CSS 4 ·
Fortify (auth) · Wayfinder (route bertipe) · MySQL/MariaDB (produksi), SQLite (lokal & tes)

## Mulai

Laptop baru? Clone repo ini, lalu jalankan satu skrip. Skrip memasang alat
yang belum ada (Git, Node 22+, PHP 8.3+, Composer), lalu menyiapkan `.env`,
database SQLite dengan data contoh, dan build tampilan. Aman diulang.

```powershell
# Windows (PowerShell biasa, bukan Administrator)
git clone https://github.com/wllmjoxx/elimdashboard.git
cd elimdashboard
.\elim setup                                                    # tambah -Mobile untuk app Expo
```

```bash
# macOS / Ubuntu
./elim setup                                                   # tambah --mobile untuk app Expo
```

Setelah itu pakai CLI `elim` (Windows: `elim ...`, macOS/Linux: `./elim ...`):

| Perintah      | Fungsi                                                    |
| ------------- | --------------------------------------------------------- |
| `elim setup`  | Pasang alat yang belum ada dan siapkan proyek (sekali)    |
| `elim dev`    | Jalankan web di http://localhost:8000                     |
| `elim update` | Ambil kode terbaru dari GitHub, pasang, migrasi, build    |
| `elim reset`  | Kosongkan database dan isi ulang data contoh              |
| `elim cek`    | Cek seperti CI (format, lint, tipe, tes)                  |
| `elim tes`    | Jalankan tes                                              |
| `elim zip`    | Buat paket upload cPanel di `deploy-folder`               |

Kalau `composer dev` bermasalah di Windows, buka dua jendela:
`php artisan serve` dan `npm run dev`.

Manual tanpa skrip: butuh PHP 8.3+ (ekstensi pdo_sqlite, mbstring, intl,
gd, zip, xmlreader), Composer 2 dan Node 22+, lalu `composer setup` dan
`php artisan migrate:fresh --seed`.

Akun dummy: `test@example.com` / `password`.

## Struktur

Aplikasi berbentuk _modular monolith_. Setiap fitur adalah modul di
`app/Modules/<Nama>` yang mendaftarkan sendiri route, migrasi, permission,
menu sidebar, seeder, dan feature flag-nya. Halaman React-nya ada di
`resources/js/pages/<key>/` dan tesnya di `tests/Modules/<Nama>/`.

```bash
php artisan make:module Events --title="Kegiatan" --icon=CalendarDays
```

Modul Tahap 1: `Core`, `Members`, `Prayer`, `Testimonies`, `Devotionals`,
`Gallery`, `Landing`.

## Pengecekan

```bash
composer ci:check   # format & lint (Pint, vp check), tipe (tsc), tes (PHPUnit)
```

CI GitHub Actions menjalankan hal yang sama di setiap pull request.

## Bekerja berdua

Baca [CONTRIBUTING.md](CONTRIBUTING.md): pembagian modul, file bersama, alur
branch dan PR, serta cara menyelesaikan konflik (termasuk lockfile).
