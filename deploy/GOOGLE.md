# Masuk dengan Google

Satu kunci Google dipakai website dan aplikasi. Selama kunci belum diisi,
tombol "Masuk dengan Google" tidak tampil. Akun Gmail biasa cukup dan gratis;
pakai akun gereja, bukan akun pribadi.

## Membuat kunci

Buka <https://console.cloud.google.com/auth/overview>. Tombol "Mulai gratis"
di halaman promosi tidak perlu diklik (itu meminta kartu kredit).

1. Pemilih project di kiri atas › **Project baru** › `GGP Elim`.
2. **Mulai**: nama aplikasi `GGP Elim`, email dukungan gereja, Audience
   **Eksternal**. Tanpa logo: logo membuat Google meninjau dulu.
3. **Klien › Buat klien** › **Aplikasi web**.
4. **URI pengalihan yang sah**, persis:
   `https://ggpelim.com/login/google/selesai`
5. Salin Client ID dan Client secret. Secret hanya tampil sekali.
6. **Audience › Publikasikan aplikasi**, supaya semua jemaat bisa masuk.

## Memasang di server

Tambahkan di `~/ggpelim/.env` lewat File Manager (jangan dikirim lewat chat
atau disimpan di Git):

```
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
```

Lalu: `cd ~/ggpelim && php artisan optimize`

## Siapa yang bisa masuk

Akun yang sudah terdaftar dan disetujui, dengan email yang sama. Email yang
belum terdaftar diarahkan ke formulir pendaftaran. Alamat selain Gmail hanya
diterima bila dikelola Google Workspace; yang lain memakai kode email. Akun
dengan autentikasi dua langkah tetap diminta kodenya.
