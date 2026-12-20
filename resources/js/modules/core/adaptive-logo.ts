/**
 * Theme versions of an uploaded logo, made in the browser:
 * - light: near-white parts turned dark, for a light page;
 * - dark: dark parts (any hue) turned white, for a dark page.
 * Bright colored parts stay as they are. Only logos with a transparent background
 * are changed (a logo on a solid white box would turn into a black box).
 * When nothing changes, or the picture cannot be read, the original URL is
 * used for both.
 */
export type LogoVariants = { light: string; dark: string };

const cache = new Map<string, Promise<LogoVariants>>();

const DARK = [24, 24, 27];
const WHITE = [250, 250, 250];

export function logoVariants(url: string): Promise<LogoVariants> {
    let found = cache.get(url);

    if (!found) {
        found = build(url).catch(() => ({ light: url, dark: url }));
        cache.set(url, found);
    }

    return found;
}

function load(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = url;
    });
}

/**
 * Files on the app's own /storage are read from the page's origin, so the
 * canvas can read them even when APP_URL names another host (localhost vs
 * 127.0.0.1).
 */
function sameOrigin(url: string): string {
    const parsed = new URL(url, window.location.href);

    return parsed.origin !== window.location.origin &&
        parsed.pathname.startsWith('/storage/')
        ? parsed.pathname + parsed.search
        : url;
}

async function build(url: string): Promise<LogoVariants> {
    const image = await load(sameOrigin(url));
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');

    if (!context) {
        return { light: url, dark: url };
    }

    context.drawImage(image, 0, 0);
    // Throws for a picture from another origin; the caller falls back.
    const source = context.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = source.data.length / 4;

    let transparent = 0;

    for (let i = 3; i < source.data.length; i += 4) {
        if (source.data[i] < 16) {
            transparent++;
        }
    }

    if (transparent / pixels < 0.05) {
        return { light: url, dark: url };
    }

    const recolor = (
        matches: (r: number, g: number, b: number) => boolean,
        to: number[],
    ): string => {
        const out = new ImageData(
            new Uint8ClampedArray(source.data),
            source.width,
            source.height,
        );
        let changed = 0;
        let opaque = 0;

        for (let i = 0; i < out.data.length; i += 4) {
            if (out.data[i + 3] < 16) {
                continue;
            }

            opaque++;
            const [r, g, b] = [out.data[i], out.data[i + 1], out.data[i + 2]];

            if (matches(r, g, b)) {
                [out.data[i], out.data[i + 1], out.data[i + 2]] = to;
                changed++;
            }
        }

        if (changed / Math.max(opaque, 1) < 0.01) {
            return url;
        }

        context.putImageData(out, 0, 0);

        return canvas.toDataURL('image/png');
    };

    // Perceived brightness, 0–255.
    const light = (r: number, g: number, b: number) =>
        0.2126 * r + 0.7152 * g + 0.0722 * b;
    const grey = (r: number, g: number, b: number) =>
        Math.max(r, g, b) - Math.min(r, g, b) < 50;

    return {
        // White or very light grey parts disappear on a light page.
        light: recolor(
            (r, g, b) => grey(r, g, b) && light(r, g, b) > 205,
            DARK,
        ),
        // Any dark part (black, dark grey, navy, dark brown) disappears on a
        // dark page, whatever its hue.
        dark: recolor((r, g, b) => light(r, g, b) < 75, WHITE),
    };
}
