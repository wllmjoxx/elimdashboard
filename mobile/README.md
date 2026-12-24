# Aplikasi Mobile GGP Elim

Aplikasi Expo (React Native) untuk jemaat dan pelayan. Datanya dari API
modul `Mobile` (`/api/v1`, lihat `app/Modules/Mobile/routes/api.php`).

## Jalankan di lokal

Cara cepat: `.\elim mobile` (Windows) atau `./elim mobile` dari root proyek.
Perintah ini mengisi IP laptop, menyalakan server web dan menampilkan QR Expo.
Cara manual:

1. Jalankan web di laptop dan buka untuk jaringan lokal:

    ```bash
    php artisan serve --host=0.0.0.0 --port=8000
    ```

    Untuk notifikasi push, jalankan juga `php artisan queue:work` dan
    `php artisan schedule:work` (atau cukup `composer dev`).

2. Salin `.env.example` ke `.env`, lalu isi `EXPO_PUBLIC_API_URL` dengan IP LAN
   laptop, misalnya `http://192.168.1.10:8000` (bukan `localhost`, karena HP
   tidak bisa membukanya).

3. Install dan jalankan:

    ```bash
    npm install
    npx expo start
    ```

    Scan QR code dengan Expo Go, atau tekan `w` untuk versi web.

## Cek sebelum commit

```bash
npm run types:check
npm run bundle:check
```

## Build rilis

Pakai EAS (`eas.json`): `eas build --platform android --profile production`.
Project Expo: `@elimmultimediaministry/ggp-elim` (ID di `app.config.ts`,
bisa ditimpa `EAS_PROJECT_ID`). APK untuk Admin › Aplikasi HP:
`eas build -p android --profile apk`. Versi minimum app
diatur di `config/modules` lewat `modules.mobile.min_version`; app yang lebih
lama diminta update.

## Skala

- Token login di-hash (sha256), berlaku 90 hari, sliding; staf ikut aturan idle.
- Rate limit per pengguna/IP (`mobile-api`, `mobile-login`, `mobile-devices`).
- Konten publik memakai ETag + `Cache-Control`; beranda di-cache 30 detik per cabang.
- Push dikirim lewat antrean dalam batch 100 dan setiap konten hanya dikirim sekali.
