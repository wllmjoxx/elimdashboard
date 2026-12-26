import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';

/**
 * iOS 26 liquid glass lens for a floating bar: what lies behind the bar is
 * barely blurred, and near the rounded edges it bends and magnifies, as
 * through the rim of a thick lens.
 *
 * Built from an SVG displacement map sized to the element. Only Chromium
 * browsers run SVG filters in `backdrop-filter`; elsewhere the element
 * keeps its CSS glass (a light blur).
 */
export function useLiquidLens<T extends HTMLElement>({
    radius = 24,
    edge = 14,
    strength = 26,
    blur = 9,
}: {
    /** Corner radius of the element, in px. */
    radius?: number;
    /** How far in from the rim the bending reaches, in px. */
    edge?: number;
    /** How much the rim bends what is behind it. */
    strength?: number;
    /** How soft what lies behind becomes; lower is clearer. */
    blur?: number;
} = {}): {
    ref: RefObject<T | null>;
    style: CSSProperties | undefined;
    filter: React.ReactNode;
} {
    const ref = useRef<T>(null);
    const id = `lens-${useId().replace(/:/g, '')}`;
    const [size, setSize] = useState<{ w: number; h: number } | null>(null);
    const [supported] = useState(lensSupported);

    useEffect(() => {
        const element = ref.current;

        if (!element || !supported) {
            return;
        }

        let timer: number | undefined;
        const measure = () => {
            // Taller for a moment: plain blur then (app.css), no new lens.
            if (element.hasAttribute('data-stretched')) {
                timer = window.setTimeout(measure, 300);

                return;
            }

            setSize((last) => {
                const w = element.offsetWidth;
                const h = element.offsetHeight;

                return last?.w === w && last.h === h ? last : { w, h };
            });
        };
        // A new lens is costly: only once the size has come to rest.
        const observer = new ResizeObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(measure, 90);
        });
        observer.observe(element);
        measure();

        return () => {
            window.clearTimeout(timer);
            observer.disconnect();
        };
    }, [supported]);

    if (!supported || !size || size.w === 0) {
        return { ref, style: undefined, filter: null };
    }

    const { w, h } = size;
    const r = Math.min(radius, h / 2);
    // Red carries the sideways push, blue the up/down push; the middle is
    // neutral grey, so only the rim bends.
    const map = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs>
<linearGradient id="r" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>
<linearGradient id="b" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="#000"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#r)"/>
<rect width="${w}" height="${h}" rx="${r}" fill="url(#b)" style="mix-blend-mode:screen"/>
<rect x="${edge}" y="${Math.min(edge, h / 2 - 1)}" width="${Math.max(w - edge * 2, 1)}" height="${Math.max(h - edge * 2, 2)}" rx="${Math.max(r - edge, 0)}" fill="rgb(128,0,128)" style="filter:blur(${edge / 2.2}px)"/>
</svg>`;

    const filter = (
        <svg
            aria-hidden="true"
            width="0"
            height="0"
            style={{ position: 'absolute', pointerEvents: 'none' }}
        >
            <filter
                id={id}
                x="0"
                y="0"
                width={w}
                height={h}
                filterUnits="userSpaceOnUse"
                colorInterpolationFilters="sRGB"
            >
                <feImage
                    href={`data:image/svg+xml;utf8,${encodeURIComponent(map)}`}
                    x="0"
                    y="0"
                    width={w}
                    height={h}
                    preserveAspectRatio="none"
                    result="map"
                />
                <feGaussianBlur
                    in="SourceGraphic"
                    stdDeviation={blur}
                    result="soft"
                />
                <feDisplacementMap
                    in="soft"
                    in2="map"
                    scale={-strength}
                    xChannelSelector="R"
                    yChannelSelector="B"
                    result="bent"
                />
                <feColorMatrix in="bent" type="saturate" values="1.6" />
            </filter>
        </svg>
    );

    return {
        ref,
        style: {
            backdropFilter: `url(#${id})`,
            WebkitBackdropFilter: `url(#${id})`,
        },
        filter,
    };
}

function lensSupported(): boolean {
    if (typeof navigator === 'undefined' || typeof CSS === 'undefined') {
        return false;
    }

    const agent = navigator.userAgent;
    const chromium = /Chrome\/|Chromium\/|Edg\//.test(agent);

    return chromium && CSS.supports('backdrop-filter', 'url(#a)');
}
