import { Platform, type TextStyle, useColorScheme } from 'react-native';

/**
 * App look: a soft mobile app (big rounded cards, pastel tints, pill
 * buttons, a floating dark pill for the tabs) dressed like the website:
 * heavy Archivo titles, small uppercase labels, warm ivory pages and the
 * dark "ember" band of the church's slides. Light and dark follow the phone.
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
    // Liquid glass (iOS 26): a see-through fill, a bright top-left rim and a
    // soft shine, over the coloured ambient light behind every screen.
    glass: 'rgba(255,255,255,0.14)',
    glassStrong: 'rgba(255,255,255,0.3)',
    glassRim: 'rgba(255,255,255,0.7)',
    glassRimLow: 'rgba(255,255,255,0.22)',
    glassShine: 'rgba(255,255,255,0.65)',
    glassShadow: '#3a2350',
    ambient: ['#f6b48a', '#c9b6f2', '#a9c8ee', '#f3d7a2'] as [
        string,
        string,
        string,
        string,
    ],
    ambientStrength: 0.3,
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
    glass: 'rgba(255,255,255,0.03)',
    glassStrong: 'rgba(255,255,255,0.12)',
    glassRim: 'rgba(255,255,255,0.32)',
    glassRimLow: 'rgba(255,255,255,0.08)',
    glassShine: 'rgba(255,255,255,0.14)',
    glassShadow: '#000000',
    ambient: ['#b4532a', '#5b3a8f', '#2b4a7a', '#8a6326'],
    ambientStrength: 0.34,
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
    // iOS footnote caps: section headers, dates, categories.
    label: {
        ...sf.body,
        fontSize: 13,
        letterSpacing: 0.1,
        textTransform: 'uppercase' as const,
    },
    button: { ...sf.uiBold, fontSize: 17, letterSpacing: -0.2 },
};

/** Corners: big soft cards, pill buttons and chips. */
export const radius = { card: 26, band: 30, field: 12, pill: 999 };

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
