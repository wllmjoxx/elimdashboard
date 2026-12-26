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

/**
 * A small logo gets soft when it is made bigger. Its edge is drawn again:
 * colours run on past the edge, the picture grows, and the soft rim becomes
 * a clean line.
 */
function sharpen(picture, side) {
    const { width, height, data } = picture.bitmap;
    const scale = side / Math.max(width, height);
    if (scale < 1.5 || !data.some((v, i) => i % 4 === 3 && v < 250)) return;

    for (let round = 0; round < 4; round++) {
        const from = Buffer.from(picture.bitmap.data);
        const to = picture.bitmap.data;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                if (from[i + 3] > (round ? 0 : 200)) continue;
                let [r, g, b, n] = [0, 0, 0, 0];
                for (let v = -1; v <= 1; v++) {
                    for (let u = -1; u <= 1; u++) {
                        const [p, q] = [x + u, y + v];
                        if (p < 0 || q < 0 || p >= width || q >= height)
                            continue;
                        const j = (q * width + p) * 4;
                        if (from[j + 3] <= (round ? 0 : 200)) continue;
                        r += from[j];
                        g += from[j + 1];
                        b += from[j + 2];
                        n++;
                    }
                }
                if (!n) continue;
                to[i] = r / n;
                to[i + 1] = g / n;
                to[i + 2] = b / n;
                // Seen by the next round, cut away again below.
                if (from[i + 3] === 0) to[i + 3] = 1;
            }
        }
    }

    picture.resize(
        Math.round(width * scale),
        Math.round(height * scale),
        Jimp.RESIZE_BICUBIC,
    );
    const steep = Math.min(6, scale * 0.6);
    const pixels = picture.bitmap.data;
    for (let i = 3; i < pixels.length; i += 4) {
        const alpha = (pixels[i] / 255 - 0.5) * steep + 0.5;
        pixels[i] = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
    }
}

const small = Math.max(mark.bitmap.width, mark.bitmap.height) < 512;
sharpen(mark, 1024);
if (small) {
    console.warn(
        'Logo di Admin kecil. Hasil terbaik dengan PNG transparan minimal 1024 x 1024.',
    );
}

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
await (await square(1024, 0.62, ground)).writeAsync(join(assets, 'icon.png'));
// Android shows the middle two thirds, cut into a circle or a rounded
// square: the logo fills some 63% of what is seen.
await (
    await square(1024, 0.42, 0x00000000)
).writeAsync(join(assets, 'adaptive-icon.png'));
await (
    await square(512, 0.96, 0x00000000)
).writeAsync(join(assets, 'splash-icon.png'));
// For a page of the other tone: white parts turned dark, or dark parts white.
const turned = await square(512, 0.96, 0x00000000);
const lightLogo = ground !== '#ffffff';
turned.scan(0, 0, 512, 512, (x, y, i) => {
    const dots = turned.bitmap.data;
    const [r, g, b] = [dots[i], dots[i + 1], dots[i + 2]];
    const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const grey = Math.max(r, g, b) - Math.min(r, g, b) < 50;
    const part = lightLogo
        ? grey
            ? Math.min(1, Math.max(0, (light - 120) / 85))
            : 0
        : Math.min(1, Math.max(0, (110 - light) / 35));
    const to = lightLogo ? [24, 24, 27] : [250, 250, 250];
    for (let k = 0; k < 3; k++) {
        dots[i + k] += Math.round((to[k] - dots[i + k]) * part);
    }
});
await turned.writeAsync(join(assets, 'logo-turned.png'));
// One flat shape for themed icons and the small notification icon.
for (const [name, size, part] of [
    ['monochrome-icon.png', 1024, 0.42],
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
