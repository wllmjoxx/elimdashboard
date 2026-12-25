import { BlurView } from 'expo-blur';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useState,
} from 'react';
import {
    Platform,
    processColor,
    StyleSheet,
    View,
    type ViewStyle,
} from 'react-native';

import {
    glassModule,
    type GlassLevel,
    NativeGlassBackdrop,
    NativeLiquidGlass,
} from '../../modules/liquid-glass';

import { type Palette, usePalette } from '@/theme';

// Glass is for what floats over a page: the tab bar, round buttons at the
// top, sheets and menus. Cards, forms and rows stay plain.

const Level = createContext<GlassLevel>(2);

/**
 * How much glass this phone draws. The native side picks it from the phone
 * and lowers it when the GPU cannot keep up (see GlassLevel.kt).
 */
export function GlassLevelProvider({ children }: { children: ReactNode }) {
    const [level, setLevel] = useState<GlassLevel>(
        () => glassModule?.getLevel() ?? 2,
    );

    useEffect(() => {
        const listener = glassModule?.addListener('onLevelChange', (change) =>
            setLevel(change.level),
        );

        return () => listener?.remove();
    }, []);

    return <Level.Provider value={level}>{children}</Level.Provider>;
}

export function useGlassLevel(): GlassLevel {
    return useContext(Level);
}

/** The page that shows through the glass. Bars go beside it, not inside. */
export function GlassBackdrop({
    children,
    style,
}: {
    children: ReactNode;
    style?: ViewStyle;
}) {
    const level = useGlassLevel();

    if (NativeGlassBackdrop) {
        // Drawn again when the level changes, so it records or stops.
        return (
            <NativeGlassBackdrop
                style={[{ flex: 1 }, style]}
                testID={`backdrop-${level}`}
            >
                {children}
            </NativeGlassBackdrop>
        );
    }

    return <View style={[{ flex: 1 }, style]}>{children}</View>;
}

/** Fills of the pane: clear for bars, denser under text (sheets). */
function fills(c: Palette, dense: boolean) {
    if (c.dark) {
        return dense
            ? { glass: 'rgba(28,28,31,0.80)', solid: 'rgba(30,30,33,0.98)' }
            : { glass: 'rgba(34,34,38,0.46)', solid: 'rgba(40,40,44,0.96)' };
    }

    return dense
        ? { glass: 'rgba(250,250,252,0.82)', solid: 'rgba(250,250,252,0.99)' }
        : { glass: 'rgba(255,255,255,0.48)', solid: 'rgba(252,252,253,0.96)' };
}

/** Fills its parent with glass; the parent gives size and position. */
export function GlassPane({
    radius,
    dense = false,
}: {
    radius: number;
    /** For panes with a lot of text on them. */
    dense?: boolean;
}) {
    const c = usePalette();
    const level = useGlassLevel();
    const fill = fills(c, dense);

    if (NativeLiquidGlass) {
        return (
            <NativeLiquidGlass
                key={level}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                glassRadius={radius}
                blurAmount={dense ? 16 : 5}
                glassTint={processColor(fill.glass) as number}
                solidTint={processColor(fill.solid) as number}
                dark={c.dark}
            />
        );
    }

    const rim = c.dark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.8)';

    return (
        <View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                { borderRadius: radius, overflow: 'hidden' },
            ]}
        >
            <BlurView
                intensity={dense ? 80 : 32}
                tint={Platform.OS === 'ios' && c.dark ? 'dark' : 'default'}
                style={StyleSheet.absoluteFill}
            />
            <View
                style={[
                    StyleSheet.absoluteFill,
                    {
                        backgroundColor: fill.glass,
                        borderRadius: radius,
                        boxShadow: `inset 0 1px 0.5px ${rim}, inset 0 0 0 0.75px ${rim}`,
                    },
                ]}
            />
        </View>
    );
}

/** Soft shadow that lifts the glass off a page of the same colour. */
export function glassShadow(c: Palette): ViewStyle {
    return {
        boxShadow: c.dark
            ? '0 8px 28px rgba(0,0,0,0.5)'
            : '0 8px 28px rgba(20,20,40,0.13), 0 0 1px rgba(20,20,40,0.22)',
    };
}
