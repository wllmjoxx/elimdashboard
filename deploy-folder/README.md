# deploy-folder

Paket siap-upload untuk cPanel muncul di sini. Buat paket baru dengan:

```bash
composer package
```

Hasilnya `ggpelim-live-TANGGAL-JAM-COMMIT.zip`: kode, `vendor` dan tampilan
sudah di-build, tanpa `.env`. Upload ke cPanel lalu ikuti
`deploy/CPANEL.md`. File ZIP tidak ikut Git (terlalu besar).
