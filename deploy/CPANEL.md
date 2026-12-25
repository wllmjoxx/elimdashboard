# Go-live di cPanel DomaiNesia: staging.ggpelim.com → ggpelim.com

Panduan ini memindahkan aplikasi yang sudah jalan di `staging.ggpelim.com` ke
domain utama `ggpelim.com`, lalu memperbaruinya ke versi terbaru (Tim
Pelayan, Jadwal, Absensi, KPI). Semua langkah lewat cPanel dan **Terminal**
cPanel (menu _Advanced › Terminal_; kalau tidak ada, minta DomaiNesia
mengaktifkan SSH).

Ganti `USER` dengan username cPanel Anda. Contoh perintah memakai folder:

| Folder          | Isi                                                              |
| --------------- | ---------------------------------------------------------------- |
| `~/ggpelim`     | Aplikasi live (baru)                                             |
| `~/staging`     | Aplikasi staging yang sekarang (sesuaikan dengan folder Anda)    |
| `~/public_html` | Document root `ggpelim.com` (akan diarahkan ke `ggpelim/public`) |

> Kode aplikasi **tidak boleh** berada di dalam `public_html`. Hanya isi folder
> `public/` yang boleh bisa dibuka dari internet; `.env` berisi kata sandi.

---

## 0. Persiapan (sekali, ±15 menit)

1. **Versi PHP**: _Software › Select PHP Version_ → **PHP 8.3 atau 8.4**.
   Centang ekstensi: `bcmath`, `ctype`, `curl`, `dom`, `fileinfo`, `gd`,
   `intl`, `mbstring`, `openssl`, `pdo_mysql`, `tokenizer`, `xml`,
   `xmlreader`, `zip` (dua terakhir untuk Excel jadwal).
   Di tab _Options_: `upload_max_filesize = 64M`, `post_max_size = 64M`,
   `memory_limit = 512M`, `max_execution_time = 120`.
2. Cek di Terminal:

    ```bash
    php -v && composer --version && git --version
    ```

    Kalau `composer` tidak ada:

    ```bash
    mkdir -p ~/bin && curl -sS https://getcomposer.org/installer | php -- --install-dir=$HOME/bin --filename=composer
    ```

3. **Node.js** (untuk build tampilan): _Software › Setup Node.js App_ → buat
   app Node **22**, _Application root_ `ggpelim-node` (folder kosong saja),
   jalankan. Di halaman itu ada perintah `source /home/USER/nodevenv/...`;
   catat. Tidak ada menu itu? Pakai cara B di langkah 4.

## 1. Backup dulu (wajib)

1. _Files › Backup_ → **Download a Home Directory Backup** dan **MySQL
   Database backup** untuk database staging.
2. Simpan juga isi `public_html` lama (website ggpelim.com sebelumnya):

    ```bash
    cd ~ && tar czf backup-public_html-$(date +%F).tar.gz public_html
    ```

## 2. Database produksi

_Databases › MySQL® Database Wizard_:

1. Buat database `USER_ggpelim`, user `USER_ggpelim`, password kuat
   (generate), beri **ALL PRIVILEGES**.
2. Pilih salah satu:
    - **Mulai bersih** (data staging hanya data uji): biarkan kosong, nanti
      diisi oleh `migrate`.
    - **Bawa data staging** (sudah ada data asli): _phpMyAdmin_ → database
      staging → _Export_ (Quick, SQL) → database baru → _Import_.

## 3. Ambil kode

Repo GitHub privat, jadi server perlu _deploy key_ (hanya baca):

```bash
ssh-keygen -t ed25519 -C ggpelim-cpanel -f ~/.ssh/github -N ""
cat ~/.ssh/github.pub
```

Salin hasilnya ke GitHub › repo › **Settings › Deploy keys › Add deploy key**
(tanpa _write access_). Lalu:

```bash
printf 'Host github.com\n  IdentityFile ~/.ssh/github\n  StrictHostKeyChecking accept-new\n' >> ~/.ssh/config
chmod 600 ~/.ssh/config
git clone git@github.com:wllmjoxx/elimdashboard.git ~/ggpelim
cd ~/ggpelim && git checkout main
```

(Kalau staging sudah di-clone dengan key, cukup jalankan `git clone` saja.)

## 4. Pasang dependensi dan build

```bash
cd ~/ggpelim
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction
```

**A. Build di server** (ada Setup Node.js App):

```bash
source /home/USER/nodevenv/ggpelim-node/22/bin/activate
cd ~/ggpelim && npm ci --no-audit --no-fund && npm run build
deactivate
```

**B. Build di laptop** (tidak ada Node di server): di laptop jalankan
`npm ci && npm run build`, kompres folder `public/build` jadi `build.zip`,
upload lewat _File Manager_ ke `~/ggpelim/public/`, lalu _Extract_.

## 5. File `.env`

```bash
cd ~/ggpelim && cp deploy/env.example .env && php artisan key:generate --force
nano .env
```

Ubah baris berikut (lainnya biarkan):

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://ggpelim.com

DB_CONNECTION=mysql
DB_HOST=localhost
DB_PORT=3306
DB_DATABASE=USER_ggpelim
DB_USERNAME=USER_ggpelim
DB_PASSWORD=isi-password-langkah-2

# cPanel tidak bisa menjalankan server SSR Node terus-menerus.
INERTIA_SSR_ENABLED=false

# Email dari domain gereja (buat dulu di Email Accounts, mis. noreply@ggpelim.com)
MAIL_MAILER=smtp
MAIL_SCHEME=smtps
MAIL_HOST=mail.ggpelim.com
MAIL_PORT=465
MAIL_USERNAME=noreply@ggpelim.com
MAIL_PASSWORD=password-email
MAIL_FROM_ADDRESS=noreply@ggpelim.com
```

> **Bawa data staging?** Salin `APP_KEY` dari `.env` staging (jangan generate
> baru), kalau tidak, data terenkripsi (2FA, sesi) tidak terbaca.

Kunci izin file:

```bash
chmod 600 .env
chmod -R 775 storage bootstrap/cache
```

## 6. Database dan cache

```bash
cd ~/ggpelim
php artisan migrate --force
php artisan storage:link
php artisan optimize
```

Mulai bersih? Buat cabang utama beserta peran, lalu isi konten awal situs
(Tentang, Jadwal, Kontak, tim pelayan). Ini bukan data dummy; **jangan**
jalankan `db:seed` biasa karena itu membuat akun uji dengan password
`password`:

```bash
php artisan db:seed --force --class="App\Modules\Core\Database\Seeders\CoreSeeder"
php artisan db:seed --force --class="App\Modules\Landing\Database\Seeders\LandingSeeder"
php artisan db:seed --force --class="App\Modules\Teams\Database\Seeders\TeamsSeeder"
php artisan db:seed --force --class="App\Modules\Schedules\Database\Seeders\SchedulesSeeder"
```

Lalu buat akun Superadmin pertama (password diketik, tidak tampil):

```bash
php artisan core:create-superadmin
```

## 7. Arahkan ggpelim.com ke aplikasi

**Cara 1 (disarankan)**: cPanel versi baru: _Domains_ → `ggpelim.com` →
_Manage_ → **Document Root** = `ggpelim/public` → Update.

**Cara 2** (document root tidak bisa diubah): ganti `public_html` dengan
symlink.

```bash
cd ~ && mv public_html public_html.old && ln -s ~/ggpelim/public ~/public_html
```

Lalu paksa HTTPS dan tanpa `www`: tambahkan di **paling atas**
`~/ggpelim/public/.htaccess`:

```apache
RewriteEngine On
RewriteCond %{HTTPS} !=on [OR]
RewriteCond %{HTTP_HOST} ^www\. [NC]
RewriteRule ^ https://ggpelim.com%{REQUEST_URI} [L,R=301]
```

## 8. SSL

_Security › SSL/TLS Status_ → centang `ggpelim.com` dan `www.ggpelim.com`
→ **Run AutoSSL**. Tunggu sampai gembok hijau.

## 9. Cron: pengingat, email, absen

_Advanced › Cron Jobs_, tambah **dua** baris (Common Settings: _Once Per
Minute_):

```bash
cd /home/USER/ggpelim && php artisan schedule:run >> /dev/null 2>&1
```

```bash
cd /home/USER/ggpelim && php artisan queue:work --stop-when-empty --max-time=50 --tries=3 >> /dev/null 2>&1
```

Yang pertama menjalankan pengingat "Siap bertugas" (tiap 15 menit) dan tugas
terjadwal lain; yang kedua mengirim email dan notifikasi.
Hapus cron lama staging yang menunjuk ke folder staging bila staging
dimatikan.

## 10. Uji sebelum diumumkan

- [ ] `https://ggpelim.com` terbuka, gembok hijau, `http://` dan `www.`
      dialihkan.
- [ ] `https://ggpelim.com/.env` → **404/403** (bukan isi file!).
- [ ] Masuk sebagai Superadmin, buka **Admin › Lokasi Absen**: pin titik
      gereja di peta, lalu dari WiFi gereja salin "IP publik Anda sekarang"
      ke kolom IP WiFi.
- [ ] _Lupa password_ atau undangan tim → email masuk (cek folder spam).
- [ ] Buat jadwal uji, kirim, setujui (Ketua + Koordinator), cek email terbit.
- [ ] `php artisan about` → Environment `production`, Debug `OFF`.

## 11. Staging setelah go-live

Pilih salah satu:

- **Pakai terus untuk uji**: pastikan `.env` staging `APP_ENV=staging`,
  database **terpisah**, dan cron-nya tetap ada.
- **Matikan**: _Domains_ → hapus `staging.ggpelim.com`, atau arahkan ke
  `https://ggpelim.com` lewat _Redirects_ (301).

## 12. Aplikasi HP

Build app dengan alamat live:

```bash
cd mobile && EXPO_PUBLIC_API_URL=https://ggpelim.com npx eas build -p android --profile production
```

## Update berikutnya (setiap ada versi baru)

```bash
cd ~/ggpelim && bash deploy/cpanel-update.sh   # hanya bila server memakai Git
```

Skrip ini: mode maintenance → `git pull` → composer → build (bila Node ada)
→ migrate → cache → keluar maintenance.

### Lewat zip dari laptop (tanpa Git di server)

1. Di laptop: klik dua kali `deploy\ambil-zip.cmd` di folder proyek (cukup
   Git; dengan PHP bisa juga `composer ambil-zip`). Paket terbaru masuk ke
   folder `deploy_file/`, namanya `TANGGAL-JAM_FITUR_COMMIT.zip` (jam WIB).
2. Terminal cPanel: `cd ~/ggpelim && php artisan down`
3. File Manager → `/home/USER` → **Upload** zip itu → **Extract** (timpa) →
   hapus zip-nya.
4. Terminal:

```bash
cd ~/ggpelim && php artisan optimize:clear && php artisan migrate --force && php artisan core:sync-permissions && php artisan optimize && php artisan up
```

### Statistik Pengunjung: data kota (sekali saja)

Supaya kota pengunjung terbaca, unduh basis data kotanya sekali. Setelah itu
diperbarui otomatis tiap bulan lewat cron.

```bash
cd ~/ggpelim && php artisan analytics:update-geo
```

## Kalau ada masalah (rollback)

```bash
cd ~/ggpelim && php artisan down
git log --oneline -5                 # cari commit sebelumnya
git checkout <commit-sebelumnya>
composer install --no-dev --optimize-autoloader
php artisan optimize && php artisan up
```

Database: impor lagi backup langkah 1 lewat phpMyAdmin. Website lama: hapus
symlink lalu `mv public_html.old public_html`.

Log error ada di `~/ggpelim/storage/logs/`.

## Cadangan database dan penjaga file

Lihat [BACKUP.md](BACKUP.md). Login Google: [GOOGLE.md](GOOGLE.md).
