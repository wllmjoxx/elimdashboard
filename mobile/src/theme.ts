import { Platform, useColorScheme } from 'react-native';

/**
 * Colors follow each phone's own system: iOS grouped-list colors on iPhone,
 * Material 3 surfaces (seeded from the church orange) on Android. The church
 * orange stays the accent on both, so the app still reads as GGP Elim.
 */
export const isIOS = Platform.OS === 'ios';

const brand = {
    flame: '#f97316',
    flameStrong: '#c2410c',
    gold: '#8a6516',
    cross: '#d92d20',
    sky: '#0a84ff',
    iris: '#bf5af2',
    band: '#1c1310',
    bandText: '#fbf6ef',
    success: '#16a34a',
};

const iosLight = {
    ...brand,
    background: '#f2f2f7', // systemGroupedBackground
    card: '#ffffff', // secondarySystemGroupedBackground
    pressed: '#d1d1d6', // systemGray4, row highlight
    fill: 'rgba(118,118,128,0.12)', // tertiarySystemFill
    text: '#000000',
    muted: '#6c6c70', // secondaryLabel
    border: '#c6c6c8', // separator
    onFlame: '#ffffff',
};

const iosDark: typeof iosLight = {
    ...brand,
    flame: '#ff9f0a',
    flameStrong: '#ffb340',
    gold: '#e0bf73',
    cross: '#ff453a',
    success: '#30d158',
    background: '#000000',
    card: '#1c1c1e',
    pressed: '#3a3a3c',
    fill: 'rgba(118,118,128,0.24)',
    text: '#ffffff',
    muted: '#98989f',
    border: '#38383a',
    onFlame: '#000000',
};

const androidLight: typeof iosLight = {
    ...brand,
    flame: '#a04100', // primary (M3, seed #f97316)
    flameStrong: '#7a3000',
    background: '#fff8f5', // surface
    card: '#fceae3', // surfaceContainer
    pressed: '#f5ddd4',
    fill: '#ffdbcb', // primaryContainer
    text: '#251913', // onSurface
    muted: '#53443d', // onSurfaceVariant
    border: '#d8c2b9', // outlineVariant
    onFlame: '#ffffff',
};

const androidDark: typeof iosLight = {
    ...brand,
    flame: '#ffb692',
    flameStrong: '#ffdbcb',
    gold: '#e0bf73',
    cross: '#ffb4ab',
    success: '#7bdc8f',
    background: '#1a110d',
    card: '#271d18',
    pressed: '#33261f',
    fill: '#7a3000',
    text: '#f0dfd8',
    muted: '#d8c2b9',
    border: '#53443d',
    onFlame: '#561f00',
};

export type Palette = typeof iosLight;

export function usePalette(): Palette {
    const dark = useColorScheme() === 'dark';

    if (isIOS) {
        return dark ? iosDark : iosLight;
    }

    return dark ? androidDark : androidLight;
}

/**
 * System type scales: iOS Dynamic Type (SF Pro) and Material 3 (Roboto).
 * Headings are bold on iOS and medium on Android, as each system does.
 */
export const type = {
    display: isIOS
        ? { fontWeight: '700' as const, letterSpacing: 0.2 }
        : { fontWeight: '500' as const, letterSpacing: 0 },
    label: isIOS
        ? { fontWeight: '600' as const, fontSize: 13, letterSpacing: -0.08 }
        : { fontWeight: '500' as const, fontSize: 12, letterSpacing: 0.5 },
    button: isIOS
        ? { fontWeight: '600' as const, fontSize: 17, letterSpacing: -0.4 }
        : { fontWeight: '500' as const, fontSize: 14, letterSpacing: 0.1 },
};

/** Corner radius of cards and controls on each system. */
export const radius = {
    card: isIOS ? 12 : 16,
    control: isIOS ? 12 : 999,
    field: isIOS ? 10 : 4,
    chip: isIOS ? 999 : 8,
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
