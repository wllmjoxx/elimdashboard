import { useColorScheme } from 'react-native';

/**
 * App look: a soft mobile app (big rounded cards, pastel tints, pill
 * buttons, a floating dark pill for the tabs) dressed like the website:
 * heavy Archivo titles, small uppercase labels, warm ivory pages and the
 * dark "ember" band of the church's slides. Light and dark follow the phone.
 */
const light = {
    background: '#f7f3ee',
    card: '#ffffff',
    text: '#16151a',
    muted: '#6e6a78',
    border: 'rgba(22,21,26,0.08)',
    fill: 'rgba(22,21,26,0.06)', // quiet buttons, inactive chips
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
    // Liquid glass (iOS 26): a see-through fill, a bright top-left rim and a
    // soft shine, over the coloured ambient light behind every screen.
    glass: 'rgba(255,255,255,0.26)',
    glassStrong: 'rgba(255,255,255,0.48)',
    glassRim: 'rgba(255,255,255,0.95)',
    glassRimLow: 'rgba(255,255,255,0.35)',
    glassShine: 'rgba(255,255,255,0.65)',
    glassShadow: '#3a2350',
    ambient: ['#ff8a3d', '#a77bff', '#4fa3ff', '#ffc24a'] as [
        string,
        string,
        string,
        string,
    ],
    ambientStrength: 0.42,
    dark: false,
};

const dark: typeof light = {
    background: '#0b0a0f',
    card: '#17161c',
    text: '#f4f3f7',
    muted: '#a29eac',
    border: 'rgba(255,255,255,0.08)',
    fill: 'rgba(255,255,255,0.08)',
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
    glass: 'rgba(255,255,255,0.05)',
    glassStrong: 'rgba(255,255,255,0.12)',
    glassRim: 'rgba(255,255,255,0.32)',
    glassRimLow: 'rgba(255,255,255,0.08)',
    glassShine: 'rgba(255,255,255,0.14)',
    glassShadow: '#000000',
    ambient: ['#f97316', '#7c3aed', '#2563eb', '#d97706'],
    ambientStrength: 0.5,
    band: '#c2410c',
    bandText: '#ffffff',
    dark: true,
};

export type Palette = typeof light;

export function usePalette(): Palette {
    return useColorScheme() === 'dark' ? dark : light;
}

/** Font files loaded in app/_layout.tsx (GGP Elim's fonts). */
export const fonts = {
    display: 'Archivo_800ExtraBold', // headings
    black: 'Archivo_900Black', // banner titles
    ui: 'Montserrat_500Medium', // labels, buttons, tabs
    uiBold: 'Montserrat_600SemiBold',
    body: 'SourceSans3_400Regular', // text
    bodySemi: 'SourceSans3_600SemiBold',
};

export const type = {
    display: { fontFamily: fonts.display, letterSpacing: -0.6 },
    // Like the website's labels: small, uppercase, wide tracking.
    label: {
        fontFamily: fonts.uiBold,
        fontSize: 11,
        letterSpacing: 1.6,
        textTransform: 'uppercase' as const,
    },
    button: { fontFamily: fonts.uiBold, fontSize: 14, letterSpacing: 0.1 },
};

/** Corners: big soft cards, pill buttons and chips. */
export const radius = { card: 26, band: 30, field: 18, pill: 999 };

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
