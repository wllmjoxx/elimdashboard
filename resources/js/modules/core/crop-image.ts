import type { Area } from 'react-easy-crop';

function load(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = src;
    });
}

/**
 * Cuts the chosen area out of a picture, after turning it by `rotation`
 * degrees, and scales it down to at most `maxWidth` pixels wide. Returns a
 * PNG file ready to upload.
 */
export async function cropImage(
    src: string,
    area: Area,
    rotation: number,
    maxWidth: number,
    name: string,
): Promise<File> {
    const image = await load(src);
    const radians = (rotation * Math.PI) / 180;
    const sin = Math.abs(Math.sin(radians));
    const cos = Math.abs(Math.cos(radians));
    const boxWidth = image.width * cos + image.height * sin;
    const boxHeight = image.width * sin + image.height * cos;

    // Draw the turned picture, then copy the chosen area out of it.
    const turned = document.createElement('canvas');
    turned.width = boxWidth;
    turned.height = boxHeight;
    const t = turned.getContext('2d')!;
    t.translate(boxWidth / 2, boxHeight / 2);
    t.rotate(radians);
    t.drawImage(image, -image.width / 2, -image.height / 2);

    const scale = Math.min(1, maxWidth / area.width);
    const out = document.createElement('canvas');
    out.width = Math.round(area.width * scale);
    out.height = Math.round(area.height * scale);
    const o = out.getContext('2d')!;
    o.imageSmoothingQuality = 'high';
    o.drawImage(
        turned,
        area.x,
        area.y,
        area.width,
        area.height,
        0,
        0,
        out.width,
        out.height,
    );

    const blob = await new Promise<Blob>((resolve, reject) =>
        out.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('crop'))),
            'image/png',
        ),
    );

    return new File([blob], name, { type: 'image/png' });
}

/** Width, height and size of a picture the user picked, before upload. */
export async function inspect(
    file: File,
): Promise<{ width: number; height: number; url: string }> {
    const url = URL.createObjectURL(file);
    const image = await load(url);

    return { width: image.naturalWidth, height: image.naturalHeight, url };
}
