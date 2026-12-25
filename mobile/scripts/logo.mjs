// Makes the app's launcher icon and splash picture from the logo uploaded
// in Admin, so both look the same. Run it before a build:
//
//   npm run logo                          logo of https://ggpelim.com
//   npm run logo -- https://alamat-lain   logo of another site
//   npm run logo -- C:\gambar\logo.png    a picture on this computer
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const Jimp = createRequire(import.meta.url)('jimp-compact');
const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const from = process.argv[2] ?? 'https://ggpelim.com';

async function logo() {
    if (!/^https?:/.test(from)) return readFile(from);

    for (const path of ['config', 'home']) {
        const response = await fetch(new URL(`/api/v1/${path}`, from), {
            headers: { Accept: 'application/json' },
        });
        const url = response.ok ? (await response.json()).logoUrl : null;
        if (!url) continue;

        const picture = await fetch(new URL(url, from));
        if (picture.ok) return Buffer.from(await picture.arrayBuffer());
    }

    return null;
}

const source = await logo();

if (!source) {
    console.error(
        'Belum ada logo di Admin (Cabang & Akses). Ikon aplikasi tidak diubah.',
    );
    process.exit(1);
}

const mark = await Jimp.read(source).catch(() => {
    console.error('Logo tidak terbaca. Unggah logo sebagai PNG atau JPG.');
    process.exit(1);
});
mark.autocrop();

// A light logo needs a dark ground, any other one a white ground.
let light = 0;
let solid = 0;
mark.scan(0, 0, mark.bitmap.width, mark.bitmap.height, (x, y, i) => {
    const [r, g, b, a] = mark.bitmap.data.subarray(i, i + 4);
    if (a < 128) return;
    solid++;
    if (0.299 * r + 0.587 * g + 0.114 * b > 200) light++;
});
const filled = solid / (mark.bitmap.width * mark.bitmap.height) > 0.98;
const ground =
    !filled && light / Math.max(1, solid) > 0.6 ? '#08080b' : '#ffffff';

/** The logo in the middle of a square, `part` of it wide or high. */
async function square(size, part, background) {
    const box = Math.round(size * part);
    const canvas = new Jimp(size, size, background);
    const fitted = mark.clone().contain(box, box);

    return canvas.composite(fitted, (size - box) / 2, (size - box) / 2);
}

await mkdir(assets, { recursive: true });
await (await square(1024, 0.72, ground)).writeAsync(join(assets, 'icon.png'));
// Android cuts its icon into a circle or a rounded square: the middle 61%
// is always seen.
await (
    await square(1024, 0.56, 0x00000000)
).writeAsync(join(assets, 'adaptive-icon.png'));
await (
    await square(512, 0.96, 0x00000000)
).writeAsync(join(assets, 'splash-icon.png'));
// One flat shape for themed icons and the small notification icon.
for (const [name, size, part] of [
    ['monochrome-icon.png', 1024, 0.56],
    ['notification-icon.png', 96, 0.9],
]) {
    if (filled) break;
    const shape = await square(size, part, 0x00000000);
    shape.scan(0, 0, size, size, (x, y, i) => {
        shape.bitmap.data[i] = 255;
        shape.bitmap.data[i + 1] = 255;
        shape.bitmap.data[i + 2] = 255;
    });
    await shape.writeAsync(join(assets, name));
}
await (
    await import('node:fs/promises')
).writeFile(
    join(assets, 'icon-ground.json'),
    `${JSON.stringify({ color: ground })}\n`,
);
console.log(`Ikon aplikasi dibuat dari logo Admin, latar ${ground}.`);
