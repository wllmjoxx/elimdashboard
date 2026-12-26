import { createContext, useContext } from 'react';
import { Platform, type TextStyle } from 'react-native';

import { useIsDark } from '@/lib/appearance';

/**
 * App look, the same as the website's admin pages: grey page with a faint
 * warm light, plain white cards, capsule buttons, one accent colour. Glass
 * only for what floats over the page. Light and dark follow the phone,
 * unless Akun › Tampilan says otherwise.
 */
const light = {
    // iOS grouped colours: grey page, white groups, hairline separators.
    background: '#f2f2f7',
    card: '#ffffff',
    text: '#000000',
    muted: '#86868b',
    tertiary: 'rgba(60,60,67,0.3)', // chevrons, placeholders
    border: 'rgba(60,60,67,0.2)', // separators
    pressed: '#e5e5ea', // row being tapped
    fill: 'rgba(118,118,128,0.12)', // quiet buttons, segmented track
    ink: '#141318', // tab bar
    onInk: '#ffffff',
    flame: '#f97316',
    flameStrong: '#c2410c',
    onFlame: '#ffffff',
    gold: '#8a6516',
    cross: '#dc2626',
    sky: '#2563eb',
    iris: '#7c3aed',
    success: '#15803d',
    // Pastel card tints.
    flameSoft: '#ffeadb',
    goldSoft: '#fff3c9',
    irisSoft: '#efe7ff',
    skySoft: '#e3eeff',
    successSoft: '#dcf5e4',
    crossSoft: '#fde4e4',
    band: '#c2410c',
    bandText: '#ffffff',
    dark: false,
};

const dark: typeof light = {
    background: '#000000',
    card: '#1c1c1e',
    text: '#ffffff',
    muted: '#98989f',
    tertiary: 'rgba(235,235,245,0.3)',
    border: 'rgba(84,84,88,0.55)',
    pressed: '#2c2c2e',
    fill: 'rgba(118,118,128,0.24)',
    ink: '#232229',
    onInk: '#ffffff',
    flame: '#fb923c',
    flameStrong: '#fdba74',
    onFlame: '#1a0d05',
    gold: '#e0bf73',
    cross: '#f87171',
    sky: '#60a5fa',
    iris: '#a78bfa',
    success: '#4ade80',
    flameSoft: 'rgba(249,115,22,0.16)',
    goldSoft: 'rgba(224,191,115,0.14)',
    irisSoft: 'rgba(167,139,250,0.16)',
    skySoft: 'rgba(96,165,250,0.16)',
    successSoft: 'rgba(74,222,128,0.14)',
    crossSoft: 'rgba(248,113,113,0.16)',
    band: '#c2410c',
    bandText: '#ffffff',
    dark: true,
};

export type Palette = typeof light;

/**
 * On a sheet or dialog of glass: cards let the page through as well,
 * instead of lying on the glass as white boxes.
 */
const lightGlass: Palette = {
    ...light,
    card: 'rgba(255,255,255,0.36)',
    muted: '#63636a',
    pressed: 'rgba(118,118,128,0.18)',
    flameSoft: 'rgba(249,115,22,0.18)',
    crossSoft: 'rgba(220,38,38,0.12)',
    successSoft: 'rgba(21,128,61,0.13)',
};
const darkGlass: Palette = {
    ...dark,
    card: 'rgba(255,255,255,0.08)',
    muted: '#b4b4bb',
    pressed: 'rgba(255,255,255,0.12)',
};

/** True inside a pane of glass (Sheet, Dialog). */
export const OnGlass = createContext(false);

/** True over a page that is dark in either theme (Masuk, pilihan akses). */
export const OnDarkPage = createContext(false);

export function usePalette(): Palette {
    const onDarkPage = useContext(OnDarkPage);
    const isDark = useIsDark() || onDarkPage;

    return useContext(OnGlass)
        ? isDark
            ? darkGlass
            : lightGlass
        : isDark
          ? dark
          : light;
}

/**
 * The phone's own typeface (SF Pro on iPhone, Roboto on Android), as iOS
 * apps use it: spread into a text style (`...sf.body`).
 */
const SYSTEM = Platform.select({
    ios: 'System',
    web: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
    default: undefined,
});

const weight = (fontWeight: TextStyle['fontWeight']): TextStyle => ({
    fontFamily: SYSTEM,
    fontWeight,
});

export const sf = {
    display: weight('700'), // titles
    black: weight('800'), // banner titles
    ui: weight('500'),
    uiBold: weight('600'),
    body: weight('400'),
    bodySemi: weight('600'),
};

export const type = {
    display: { ...sf.display, letterSpacing: -0.4 },
    // Small quiet line: dates, categories, status.
    label: { ...sf.ui, fontSize: 14, letterSpacing: -0.1 },
    button: { ...sf.uiBold, fontSize: 17, letterSpacing: -0.2 },
};

/** Corners: big soft cards, pill buttons and chips. */
export const radius = { card: 22, band: 28, field: 12, pill: 999 };

/** iOS text sizes (points), used across screens. */
export const ios = {
    largeTitle: 34,
    title1: 28,
    title2: 22,
    title3: 20,
    headline: 17,
    body: 17,
    callout: 16,
    subhead: 15,
    footnote: 13,
    caption: 12,
    row: 52, // list row height
    margin: 16, // screen side margin
};

/** The website's dark band: near-black with orange and magenta light. */
export const ember = {
    base: '#0b0a0f',
    glowA: 'rgba(249,115,22,0.42)', // orange, bottom left
    glowB: 'rgba(192,38,211,0.30)', // magenta, top right
    glowC: 'rgba(245,158,11,0.22)', // gold, bottom right
    text: '#ffffff',
    muted: 'rgba(255,255,255,0.72)',
    accent: '#fdba74',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
