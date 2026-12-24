# deploy-folder

Paket siap-upload untuk cPanel muncul di sini. Buat paket baru dengan:

```bash
composer package
```

Hasilnya `TANGGAL-JAM_FITUR_COMMIT.zip` (jam WIB, nama fitur dari commit
terakhir), misalnya `20261224-1254_halaman-error_1bda9d4.zip`. Nama fitur
bisa ditulis sendiri: `composer package -- "halaman error"`. Isinya kode,
`vendor` dan tampilan yang sudah di-build, tanpa `.env`.

Paket yang dibuat Claude di cloud ada di branch GitHub `deploy-file`. Di
laptop, `deploy\ambil-zip.cmd` (klik dua kali) atau `composer ambil-zip` menyalinnya ke folder `deploy_file/` (tidak
ikut Git); upload dari sana. Upload ke cPanel lalu ikuti
`deploy/CPANEL.md`. File ZIP tidak ikut Git (terlalu besar).
