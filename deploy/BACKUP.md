# Cadangan database dan penjaga file

## Cadangan database

Tiap 6 jam (bisa diubah di Pengaturan › Cadangan database) database disalin ke ZIP
berpassword (AES-256), disimpan di `storage/app/private/backups` (12 terakhir)
dan dikirim ke email. Butuh cron `schedule:run` (CPANEL.md bagian 9).

Isi di `~/ggpelim/.env`, lalu `php artisan optimize`:

```
BACKUP_PASSWORD="password panjang yang hanya dipakai di sini"
BACKUP_EMAIL=alamat@gmail.com
```

Beberapa alamat dipisah koma. Coba sekarang: `php artisan backup:database`.

Simpan di luar server (misalnya di pengelola password), karena tanpa keduanya
cadangan tidak bisa dipakai:

- `BACKUP_PASSWORD`, untuk membuka ZIP;
- `APP_KEY` dari `.env`, untuk membaca pokok doa yang tersimpan terenkripsi.

Tidak ikut dicadangkan: foto, video, dan APK (`storage/app`), sesi masuk, kode
OTP, dan token app. Setelah pemulihan semua orang masuk ulang.

### Memulihkan

1. `cd ~/ggpelim && php artisan down`
2. Buka ZIP dengan 7-Zip dan passwordnya.
3. cPanel › phpMyAdmin › pilih database › Import › file `.sql`. Isi database
   sekarang diganti seluruhnya oleh isi cadangan.
4. `php artisan migrate --force && php artisan optimize && php artisan up`

## Penjaga file

Tiap jam file di server dibandingkan dengan `integrity.json` dari zip rilis.
File yang diubah, hilang, atau asing dilaporkan ke Superadmin lewat lonceng dan
email. Periksa sekarang: `php artisan guard:check`.

Setelah mengunggah zip baru tidak perlu apa-apa. Jangan mengubah file langsung
di File Manager selain `.env`: itu akan dilaporkan sebagai perubahan.

Penjaga ini memberi tahu, tidak memperbaiki. Bila ada laporan yang tidak
dikenal: ganti password cPanel dan email, extract ulang zip rilis terakhir,
lalu kirim daftarnya ke pengelola website.

Tiap jam juga diperiksa alamat DNS domain dan masa berlaku sertifikat HTTPS
(`php artisan guard:domain`). Ringkasannya ada di Pengaturan › Cek keamanan.
