import { LinearGradient } from 'expo-linear-gradient';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useState,
} from 'react';
import {
    Animated,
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

import { Material } from './material';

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

/** Fills of the pane: nearly clear for bars, as in the web admin, about a third filled under text (sheets). */
function fills(c: Palette, dense: boolean) {
    if (c.dark) {
        return dense
            ? { glass: 'rgba(30,30,36,0.42)', solid: 'rgba(30,30,33,0.95)' }
            : { glass: 'rgba(255,255,255,0.05)', solid: 'rgba(40,40,44,0.88)' };
    }

    return dense
        ? { glass: 'rgba(248,248,251,0.38)', solid: 'rgba(250,250,252,0.95)' }
        : { glass: 'rgba(255,255,255,0.2)', solid: 'rgba(252,252,253,0.88)' };
}

function dropFills(c: Palette) {
    return c.dark
        ? { glass: 'rgba(255,255,255,0.15)', solid: 'rgba(84,84,90,0.98)' }
        : { glass: 'rgba(120,120,136,0.14)', solid: 'rgba(224,224,230,0.98)' };
}

/** Fills its parent with glass; the parent gives size and position. */
export function GlassPane({
    radius,
    dense = false,
    drop = false,
    firm = false,
}: {
    radius: number;
    /** For panes with a lot of text on them. */
    dense?: boolean;
    /** A clear drop that lies on another pane: the open tab. */
    drop?: boolean;
    /** Readable over anything, a photo too: a message at the top. */
    firm?: boolean;
}) {
    const c = usePalette();
    const level = useGlassLevel();
    const fill = drop
        ? dropFills(c)
        : firm
          ? {
                ...fills(c, true),
                glass: c.dark
                    ? 'rgba(44,44,52,0.55)'
                    : 'rgba(250,250,252,0.64)',
            }
          : fills(c, dense);

    if (NativeLiquidGlass) {
        return (
            <NativeLiquidGlass
                key={level}
                pointerEvents="none"
                style={StyleSheet.absoluteFill}
                glassRadius={radius}
                blurAmount={dense || firm ? 9 : drop ? 1.5 : 3.5}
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
            <Material dense={dense || firm} dark={c.dark} />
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

/**
 * Light that runs over the glass as it moves: `move` is how far the pane
 * still is from its place.
 */
export function GlassSheen({
    radius,
    move,
    range,
}: {
    radius: number;
    move: Animated.Value;
    range: number;
}) {
    const c = usePalette();
    const white = (alpha: number) =>
        `rgba(255,255,255,${c.dark ? alpha * 0.3 : alpha})`;

    return (
        <View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                { borderRadius: radius, overflow: 'hidden' },
            ]}
        >
            <LinearGradient
                colors={[white(0.34), white(0.04), white(0), white(0.14)]}
                locations={[0, 0.3, 0.7, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.7, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <Animated.View
                style={{
                    position: 'absolute',
                    top: -60,
                    bottom: -60,
                    width: 110,
                    transform: [
                        {
                            translateX: move.interpolate({
                                inputRange: [0, range],
                                outputRange: [-190, 460],
                                extrapolate: 'clamp',
                            }),
                        },
                        { rotate: '18deg' },
                    ],
                }}
            >
                <LinearGradient
                    colors={[white(0), white(0.5), white(0)]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flex: 1 }}
                />
            </Animated.View>
        </View>
    );
}
