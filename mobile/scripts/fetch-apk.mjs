// Downloads a finished Android build from Expo into mobile/apk/.
//
//   npm run ambil-apk              newest finished build
//   npm run ambil-apk -- 1.2.0     newest build of that app version
//   npm run ambil-apk -- --list    list recent builds
//
// Needs `npx eas-cli login` once on this computer.
import { execSync } from 'node:child_process';
import { createWriteStream, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = process.argv[2];

let builds;
try {
    const out = execSync(
        'npx eas-cli build:list --platform android --status finished --limit 20 --json --non-interactive',
        {
            cwd: root,
            encoding: 'utf8',
            stdio: ['ignore', 'pipe', 'inherit'],
            maxBuffer: 32 * 1024 * 1024,
        },
    );
    builds = JSON.parse(out.slice(out.indexOf('[')));
} catch {
    console.error(
        'Gagal membaca daftar build dari Expo. Sudah login? Jalankan: npx eas-cli login',
    );
    process.exit(1);
}

const url = (b) => b.artifacts?.applicationArchiveUrl ?? b.artifacts?.buildUrl;
const apks = builds.filter((b) => url(b)?.endsWith('.apk'));

if (arg === '--list') {
    for (const b of apks) {
        console.log(
            `${b.appVersion?.padEnd(8)} ${b.createdAt?.slice(0, 16).replace('T', ' ')}  ${b.buildProfile ?? ''}`,
        );
    }
    process.exit(0);
}

const build = arg ? apks.find((b) => b.appVersion === arg) : apks[0];

if (!build) {
    console.error(
        arg
            ? `Tidak ada APK versi ${arg}. Lihat daftarnya: npm run ambil-apk -- --list`
            : 'Belum ada build APK yang selesai.',
    );
    process.exit(1);
}

const folder = join(root, 'apk');
mkdirSync(folder, { recursive: true });
const file = join(folder, `ggp-elim-${build.appVersion}.apk`);

console.log(`Mengunduh APK versi ${build.appVersion}...`);
const response = await fetch(url(build));

if (!response.ok || !response.body) {
    console.error(`Gagal mengunduh (HTTP ${response.status}).`);
    process.exit(1);
}

await pipeline(Readable.fromWeb(response.body), createWriteStream(file));
console.log(
    `Selesai: ${file} (${(statSync(file).size / 1048576).toFixed(1)} MB)`,
);
console.log('Unggah file ini di Admin > Aplikasi HP dengan versi yang sama.');
