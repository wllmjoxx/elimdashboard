import { useColorScheme } from 'react-native';

// Brand colors from resources/css/app.css (light and dark), so the app and
// the website read as one church.
const light = {
    background: '#f6f3ee',
    card: '#ffffff',
    text: '#1c1c1e',
    muted: '#6b6b70',
    border: '#e4ded3',
    flame: '#f97316',
    flameStrong: '#c2410c',
    gold: '#8a6516',
    cross: '#b91c1c',
    sky: '#0a84ff',
    iris: '#bf5af2',
    band: '#120b08',
    bandText: '#fbf6ef',
    success: '#15803d',
};

const dark: typeof light = {
    background: '#08080b',
    card: '#121216',
    text: '#f4f4f5',
    muted: '#a1a1aa',
    border: '#26262b',
    flame: '#fb923c',
    flameStrong: '#fdba74',
    gold: '#e0bf73',
    cross: '#f87171',
    sky: '#409cff',
    iris: '#da8fff',
    band: '#140c08',
    bandText: '#fbf6ef',
    success: '#4ade80',
};

export type Palette = typeof light;

export function usePalette(): Palette {
    return useColorScheme() === 'dark' ? dark : light;
}

// Event-slide typography: heavy, tight headings and wide uppercase labels.
export const type = {
    display: { fontWeight: '900' as const, letterSpacing: -0.6 },
    label: {
        fontWeight: '700' as const,
        letterSpacing: 2,
        textTransform: 'uppercase' as const,
        fontSize: 11,
    },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
