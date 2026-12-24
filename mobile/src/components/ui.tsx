import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import {
    Children,
    createContext,
    Fragment,
    isValidElement,
    type ReactNode,
    useContext,
    useState,
} from 'react';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import {
    ActivityIndicator,
    Modal,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    type TextInputProps,
    View,
    type ViewStyle,
} from 'react-native';
import {
    SafeAreaView,
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useTabBarInset } from './tab-inset';

import {
    fonts,
    sf,
    type Palette,
    ember,
    radius,
    space,
    type,
    usePalette as usePagePalette,
} from '@/theme';

// Building blocks of the app: soft rounded cards, pastel tints, pill
// buttons and chips, in GGP Elim's orange with Archivo headings.

/** Card tints a screen can pick for a Panel. */
export type Tone = 'plain' | 'flame' | 'gold' | 'iris' | 'sky' | 'success';

// Inside a Band (orange banner) text and buttons switch to light colors.
const InBand = createContext(false);

// Inside a white card, fields turn grey so they still show.
const OnCard = createContext(false);

function usePalette(): Palette {
    const page = usePagePalette();
    const inBand = useContext(InBand);

    if (!inBand) return page;

    return {
        ...page,
        text: '#ffffff',
        muted: 'rgba(255,255,255,0.86)',
        flame: '#ffffff',
        flameStrong: ember.accent,
        fill: 'rgba(255,255,255,0.14)',
        onFlame: '#141318',
        border: 'rgba(255,255,255,0.22)',
        card: 'rgba(255,255,255,0.08)',
    };
}

/** Light tap feedback on iPhone. */
export function tap() {
    if (Platform.OS === 'ios') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
}

/**
 * Liquid glass edge (iOS 26): see-through fill and a rim that is bright on
 * the top-left, where the light falls, and faint on the bottom-right.
 */
export function glassStyle(c: Palette, strong = false): ViewStyle {
    return {
        backgroundColor: strong ? c.glassStrong : c.glass,
        borderWidth: 1,
        borderTopColor: c.glassRim,
        borderLeftColor: c.glassRim,
        borderRightColor: c.glassRimLow,
        borderBottomColor: c.glassRimLow,
    };
}

/**
 * The rim of a convex pane (iOS 26 liquid glass): light bends at the
 * edges, so the top and bottom edges catch a bright line, the sides darken
 * a little, and a thin inner rim follows the curve. Place inside a clipped,
 * rounded parent.
 */
export function GlassEdges({
    radius: corner,
}: {
    radius: number;
    /** Kept for older callers. */
    bevel?: number;
}) {
    const c = usePalette();
    const w = (alpha: number) =>
        `rgba(255,255,255,${(c.dark ? alpha * 0.38 : alpha).toFixed(3)})`;

    return (
        <>
            {/* Convex body: light pools at the top, a glint at the bottom. */}
            <LinearGradient
                colors={[w(0.4), w(0.08), w(0), w(0), w(0.06), w(0.26)]}
                locations={[0, 0.07, 0.3, 0.72, 0.93, 1]}
                style={StyleSheet.absoluteFill}
            />
            {/* Sides bend away from the light. */}
            <LinearGradient
                colors={[
                    c.dark ? 'rgba(0,0,0,0.28)' : 'rgba(60,40,80,0.08)',
                    'rgba(0,0,0,0)',
                    'rgba(0,0,0,0)',
                    c.dark ? 'rgba(0,0,0,0.28)' : 'rgba(60,40,80,0.08)',
                ]}
                locations={[0, 0.08, 0.92, 1]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={StyleSheet.absoluteFill}
            />
            {/* Specular glints on two corners. */}
            <Glint
                size={corner * 2.2}
                top={-corner * 0.6}
                left={-corner * 0.6}
                c={c}
            />
            <Glint
                size={corner * 1.6}
                bottom={-corner * 0.5}
                right={-corner * 0.5}
                c={c}
                soft
            />
            {/* Thick glass rim: light caught inside the edge, brightest
                top-left, a soft glow rather than a drawn line. */}
            <View
                pointerEvents="none"
                style={[
                    StyleSheet.absoluteFill,
                    { borderRadius: corner, boxShadow: rimShadow(c) },
                ]}
            />
        </>
    );
}

/** Inset shadows that read as the thick, glowing rim of a glass slab. */
export function rimShadow(c: Palette) {
    const k = c.dark ? 0.42 : 1;
    const a = (alpha: number) => (alpha * k).toFixed(3);

    return [
        `inset 0 2px 1px rgba(255,255,255,${a(1)})`,
        `inset 0 0 0 1px rgba(255,255,255,${a(0.3)})`,
        `inset 0 0 6px 1px rgba(255,255,255,${a(0.55)})`,
        `inset 8px 12px 18px -6px rgba(255,255,255,${a(0.85)})`,
        `inset -6px -10px 18px -6px rgba(255,255,255,${a(0.5)})`,
        `inset 0 -14px 26px -10px ${c.dark ? 'rgba(0,0,0,0.4)' : 'rgba(70,50,110,0.14)'}`,
    ].join(', ');
}

function Glint({
    size,
    c,
    soft,
    ...place
}: {
    size: number;
    c: Palette;
    soft?: boolean;
    top?: number;
    left?: number;
    right?: number;
    bottom?: number;
}) {
    const peak = (c.dark ? 0.1 : 0.32) * (soft ? 0.6 : 1);

    return (
        <View
            style={{
                position: 'absolute',
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
                ...place,
            }}
        >
            {GLINT_RINGS.map((scale) => (
                <View
                    key={scale}
                    style={{
                        position: 'absolute',
                        width: size * scale,
                        height: size * scale,
                        borderRadius: size,
                        backgroundColor: '#ffffff',
                        opacity: peak / GLINT_RINGS.length,
                    }}
                />
            ))}
        </View>
    );
}

const GLINT_RINGS = Array.from({ length: 10 }, (_, i) => 1 - i * 0.09);

/** Soft drop shadow that lifts a glass surface off the page. */
export function depth(c: Palette, level: 1 | 2 = 1): ViewStyle {
    return {
        shadowColor: c.glassShadow,
        shadowOpacity: c.dark ? 0.55 : level === 1 ? 0.16 : 0.22,
        shadowRadius: level === 1 ? 24 : 34,
        shadowOffset: { width: 0, height: level === 1 ? 12 : 18 },
    };
}

/**
 * A surface. By default a flat iOS card (white group on the grey page);
 * with `overlay` a pane of liquid glass, for things that float over the
 * page (bars, sheets, menus). Children sit on top; `style` sets padding,
 * layout and size.
 */
export function Glass({
    children,
    style,
    onPress,
    radius: corner = radius.card,
    overlay,
    label,
}: {
    children?: ReactNode;
    style?: ViewStyle;
    onPress?: () => void;
    radius?: number;
    overlay?: boolean;
    /** Kept for older callers; cards are plain now. */
    tintColor?: string;
    strong?: boolean;
    label?: string;
}) {
    const c = usePalette();
    const pane = overlay ? (
        <View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                { borderRadius: corner, overflow: 'hidden' },
            ]}
        >
            <BlurView
                intensity={100}
                tint={c.dark ? 'systemUltraThinMaterialDark' : 'default'}
                experimentalBlurMethod="dimezisBlurView"
                style={StyleSheet.absoluteFill}
            />
            <View
                style={[StyleSheet.absoluteFill, { backgroundColor: c.glass }]}
            />
            <GlassEdges radius={corner} />
        </View>
    ) : null;
    const base = (pressed: boolean): ViewStyle => ({
        borderRadius: corner,
        ...(overlay
            ? depth(c, 2)
            : {
                  backgroundColor: pressed ? c.pressed : c.card,
                  overflow: 'hidden',
              }),
        ...style,
    });

    if (!onPress) {
        return (
            <View style={base(false)}>
                {pane}
                <OnCard.Provider value={!overlay}>{children}</OnCard.Provider>
            </View>
        );
    }

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => base(pressed)}
        >
            {pane}
            <OnCard.Provider value={!overlay}>{children}</OnCard.Provider>
        </Pressable>
    );
}

/**
 * Room for the see-through header of a stack screen (0 on tab roots, which
 * draw their own TopBar).
 */
export function useContentTop(): number {
    return useContext(HeaderHeightContext) ?? 0;
}

/** Full-screen ambient light, for screens built on a list. */
export function Backdrop({ children }: { children: ReactNode }) {
    const c = usePalette();

    return (
        <View style={{ flex: 1, backgroundColor: c.background }}>
            {children}
        </View>
    );
}

/**
 * Coloured light behind every screen, so the glass has something to show
 * through: soft orange, violet, blue and gold, like iOS wallpapers.
 */
export function Ambient() {
    const c = usePalette();
    const [a, b, d, e] = c.ambient;

    return (
        <View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                { backgroundColor: c.background, overflow: 'hidden' },
            ]}
        >
            <Blob color={a} size={520} left={-220} top={-160} c={c} />
            <Blob color={b} size={480} right={-220} top={160} c={c} />
            <Blob color={d} size={520} left={-180} bottom={-40} c={c} />
            <Blob color={e} size={380} right={-140} bottom={-160} c={c} />
        </View>
    );
}

function Blob({
    color,
    size,
    c,
    ...place
}: {
    color: string;
    size: number;
    c: Palette;
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
}) {
    return (
        <View
            style={{
                position: 'absolute',
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
                ...place,
            }}
        >
            {BLOB_RINGS.map((scale) => (
                <View
                    key={scale}
                    style={{
                        position: 'absolute',
                        width: size * scale,
                        height: size * scale,
                        borderRadius: size,
                        backgroundColor: color,
                        opacity: c.ambientStrength / 7,
                    }}
                />
            ))}
        </View>
    );
}

// Many faint rings read as one soft light (no blur needed, fast on Android).
const BLOB_RINGS = Array.from({ length: 30 }, (_, i) => 1 - i * 0.031);

/** Two-colour fill of the round icons on menu cards, as on Pilih akses. */
export const toneGradient: Record<
    Exclude<Tone, 'plain'> | 'danger',
    [string, string]
> = {
    flame: ['#fb923c', '#ea580c'],
    gold: ['#fbbf24', '#d97706'],
    iris: ['#a78bfa', '#7c3aed'],
    sky: ['#60a5fa', '#2563eb'],
    success: ['#34d399', '#059669'],
    danger: ['#f87171', '#dc2626'],
};

/** iOS settings icon: rounded square in a tone, white glyph. */
export function IconOrb({
    icon,
    tone = 'flame',
    size = 30,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    tone?: keyof typeof toneGradient;
    size?: number;
}) {
    return (
        <LinearGradient
            colors={toneGradient[tone]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{
                width: size,
                height: size,
                borderRadius: size * 0.27,
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <Ionicons name={icon} size={size * 0.6} color="#ffffff" />
        </LinearGradient>
    );
}

function tint(c: Palette, tone: Tone): string {
    switch (tone) {
        case 'flame':
            return c.flameSoft;
        case 'gold':
            return c.goldSoft;
        case 'iris':
            return c.irisSoft;
        case 'sky':
            return c.skySoft;
        case 'success':
            return c.successSoft;
        default:
            return c.card;
    }
}

export function Screen({
    children,
    refreshing,
    onRefresh,
    padded = true,
    top,
}: {
    children: ReactNode;
    refreshing?: boolean;
    onRefresh?: () => void;
    padded?: boolean;
    /** Tab root without a system header: keep clear of the status bar. */
    top?: boolean;
}) {
    const c = usePalette();
    const inset = useTabBarInset();
    const headerTop = useContentTop();

    return (
        <SafeAreaView
            edges={top ? ['top', 'left', 'right'] : ['left', 'right']}
            style={{ flex: 1, backgroundColor: c.background }}
        >
            <ScrollView
                scrollIndicatorInsets={{ bottom: inset }}
                contentContainerStyle={{
                    padding: padded ? space.lg : 0,
                    paddingTop: (padded ? space.lg : 0) + (top ? 0 : headerTop),
                    paddingBottom: space.xxl + inset,
                    gap: space.xl,
                }}
                refreshControl={
                    onRefresh ? (
                        <RefreshControl
                            refreshing={!!refreshing}
                            onRefresh={onRefresh}
                            tintColor={c.flame}
                            colors={[c.flame]}
                        />
                    ) : undefined
                }
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
            >
                {children}
            </ScrollView>
        </SafeAreaView>
    );
}

/** Small line above a title: a date, a status or a category. */
export function Label({
    children,
    color,
}: {
    children: ReactNode;
    color?: string;
}) {
    const c = usePalette();

    return (
        <Text style={[type.label, { color: color ?? c.flameStrong }]}>
            {children}
        </Text>
    );
}

export function Heading({
    children,
    size = 24,
    color,
}: {
    children: ReactNode;
    size?: number;
    color?: string;
}) {
    const c = usePalette();

    return (
        <Text
            accessibilityRole="header"
            style={[
                type.display,
                {
                    fontSize: size,
                    lineHeight: Math.round(size * 1.18),
                    color: color ?? c.text,
                },
            ]}
        >
            {children}
        </Text>
    );
}

export function Body({
    children,
    muted,
    size = 16,
}: {
    children: ReactNode;
    muted?: boolean;
    size?: number;
}) {
    const c = usePalette();

    return (
        <Text
            style={{
                ...sf.body,
                fontSize: size,
                lineHeight: Math.round(size * 1.45),
                color: muted ? c.muted : c.text,
            }}
        >
            {children}
        </Text>
    );
}

/** Section title (iOS title 2) with an optional tinted "Lihat semua". */
export function SectionTitle({
    children,
    action,
    onAction,
}: {
    children: ReactNode;
    action?: string;
    onAction?: () => void;
}) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                marginBottom: -space.sm,
            }}
        >
            <Text
                accessibilityRole="header"
                style={[type.display, { fontSize: 22, color: c.text }]}
            >
                {children}
            </Text>
            {action && onAction ? (
                <Pressable onPress={onAction} hitSlop={10}>
                    <Text style={{ ...sf.body, fontSize: 17, color: c.flame }}>
                        {action}
                    </Text>
                </Pressable>
            ) : null}
        </View>
    );
}

/** iOS card: a white rounded group on the grey page. */
export function Panel({
    children,
    onPress,
    style,
}: {
    children: ReactNode;
    onPress?: () => void;
    style?: ViewStyle;
    /** Kept for older callers; cards are plain now. */
    tone?: Tone;
}) {
    return (
        <Glass
            onPress={onPress}
            style={{ padding: space.lg, gap: space.sm, ...style }}
        >
            {children}
        </Glass>
    );
}

/**
 * The website's dark "ember" band: near-black with soft orange, magenta
 * and gold light, for a welcome, a theme or a key call to action. Text and
 * buttons inside switch to light colors.
 */
export function Band({
    children,
    padding = space.xl,
}: {
    children: ReactNode;
    padding?: number;
}) {
    return (
        <View
            style={{
                borderRadius: radius.band,
                overflow: 'hidden',
                backgroundColor: ember.base,
            }}
        >
            <Glow color={ember.glowA} size={300} left={-120} bottom={-150} />
            <Glow color={ember.glowB} size={240} right={-100} top={-120} />
            <Glow color={ember.glowC} size={180} right={-40} bottom={-110} />
            <LinearGradient
                colors={['rgba(11,10,15,0)', 'rgba(11,10,15,0.35)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={{ position: 'absolute', inset: 0 }}
            />
            <View style={{ padding, gap: space.md }}>
                <InBand.Provider value={true}>{children}</InBand.Provider>
            </View>
        </View>
    );
}

/** A soft round light, layered rings so it fades out without a blur. */
function Glow({
    color,
    size,
    ...place
}: {
    color: string;
    size: number;
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
}) {
    return (
        <View
            pointerEvents="none"
            style={{
                position: 'absolute',
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
                ...place,
            }}
        >
            {RINGS.map((scale) => (
                <View
                    key={scale}
                    style={{
                        position: 'absolute',
                        width: size * scale,
                        height: size * scale,
                        borderRadius: size,
                        backgroundColor: color,
                        opacity: 0.11,
                    }}
                />
            ))}
        </View>
    );
}

/**
 * Top of a tab screen, in place of the system header: the GGP ELIM
 * wordmark (or a title) on the left, round icon buttons on the right.
 */
export function TopBar({
    title,
    subtitle,
    actions = [],
}: {
    title?: string;
    subtitle?: string;
    actions?: {
        icon: keyof typeof Ionicons.glyphMap;
        label: string;
        onPress: () => void;
        badge?: boolean;
    }[];
}) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                paddingTop: space.xs,
            }}
        >
            {title ? (
                <View style={{ flex: 1 }}>
                    {subtitle ? <Label>{subtitle}</Label> : null}
                    <Text
                        accessibilityRole="header"
                        style={[
                            type.display,
                            { fontSize: 34, lineHeight: 41, color: c.text },
                        ]}
                    >
                        {title}
                    </Text>
                </View>
            ) : (
                <View
                    style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.sm + 2,
                    }}
                >
                    <View
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: 20,
                            backgroundColor: c.ink,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <FlameMark size={20} />
                    </View>
                    <View>
                        <Text
                            style={{
                                ...sf.black,
                                fontSize: 17,
                                letterSpacing: 0.4,
                                color: c.text,
                            }}
                        >
                            GGP ELIM
                        </Text>
                        <Text
                            style={[
                                type.label,
                                { fontSize: 9, color: c.muted, marginTop: -1 },
                            ]}
                        >
                            Rumah Kasih Karunia
                        </Text>
                    </View>
                </View>
            )}
            {actions.map((action) => (
                <Pressable
                    key={action.label}
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    hitSlop={6}
                    onPress={() => {
                        tap();
                        action.onPress();
                    }}
                    style={({ pressed }) => ({
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        ...glassStyle(c, true),
                        ...depth(c),
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: [{ scale: pressed ? 0.94 : 1 }],
                    })}
                >
                    <Ionicons name={action.icon} size={20} color={c.text} />
                    {action.badge ? (
                        <View
                            style={{
                                position: 'absolute',
                                top: 10,
                                right: 11,
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: c.flame,
                                borderWidth: 1.5,
                                borderColor: c.card,
                            }}
                        />
                    ) : null}
                </Pressable>
            ))}
        </View>
    );
}

/** GGP Elim's flame (the app icon's mark), orange to gold. */
export function FlameMark({ size = 20 }: { size?: number }) {
    return (
        <Image
            source={require('../../assets/splash-icon.png')}
            style={{ width: size, height: size }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
        />
    );
}

/**
 * Pill button: orange (primary), soft (outline) or red (danger). Inside a
 * Band the primary button turns white.
 */
export function Button({
    title,
    onPress,
    variant = 'primary',
    loading,
    disabled,
    icon,
    size = 'md',
}: {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'outline' | 'danger';
    loading?: boolean;
    disabled?: boolean;
    icon?: keyof typeof Ionicons.glyphMap;
    size?: 'md' | 'sm';
}) {
    const c = usePalette();
    const background =
        variant === 'primary'
            ? c.flame
            : variant === 'danger'
              ? c.crossSoft
              : c.fill;
    const foreground =
        variant === 'primary'
            ? c.onFlame
            : variant === 'danger'
              ? c.cross
              : c.text;

    return (
        <Pressable
            onPress={() => {
                tap();
                onPress();
            }}
            disabled={disabled || loading}
            accessibilityRole="button"
            accessibilityState={{ disabled: disabled || loading }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                gap: space.sm,
                backgroundColor: background,
                borderRadius: radius.pill,
                minHeight: size === 'sm' ? 38 : 50,
                paddingHorizontal: size === 'sm' ? space.lg : space.xl,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: disabled ? 0.45 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
        >
            {loading ? (
                <ActivityIndicator color={foreground} />
            ) : (
                <>
                    {icon ? (
                        <Ionicons
                            name={icon}
                            size={size === 'sm' ? 16 : 18}
                            color={foreground}
                        />
                    ) : null}
                    <Text
                        style={[
                            type.button,
                            { color: foreground },
                            size === 'sm' && { fontSize: 13 },
                        ]}
                    >
                        {title}
                    </Text>
                </>
            )}
        </Pressable>
    );
}

export function Field({
    label,
    error,
    hint,
    ...input
}: TextInputProps & { label: string; error?: string; hint?: string }) {
    const c = usePalette();
    const onCard = useContext(OnCard);
    const [focused, setFocused] = useState(false);

    return (
        <View style={{ gap: space.sm }}>
            <Text
                style={[
                    type.label,
                    { color: c.muted, marginLeft: onCard ? 2 : space.lg },
                ]}
            >
                {label}
            </Text>
            <TextInput
                placeholderTextColor={c.muted}
                selectionColor={c.flame}
                cursorColor={c.flame}
                {...input}
                onFocus={(event) => {
                    setFocused(true);
                    input.onFocus?.(event);
                }}
                onBlur={(event) => {
                    setFocused(false);
                    input.onBlur?.(event);
                }}
                style={{
                    ...sf.body,
                    backgroundColor: onCard ? c.fill : c.card,
                    borderWidth: 1.5,
                    borderColor: error
                        ? c.cross
                        : focused
                          ? c.flame
                          : 'transparent',
                    borderRadius: radius.field,
                    color: c.text,
                    paddingHorizontal: space.lg,
                    paddingVertical: 13,
                    fontSize: 17,
                    minHeight: input.multiline ? 120 : undefined,
                    textAlignVertical: input.multiline ? 'top' : 'center',
                }}
            />
            {error ? (
                <Text
                    style={{
                        ...sf.body,
                        color: c.cross,
                        fontSize: 14,
                    }}
                >
                    {error}
                </Text>
            ) : null}
            {hint && !error ? (
                <Text
                    style={{
                        ...sf.body,
                        color: c.muted,
                        fontSize: 14,
                    }}
                >
                    {hint}
                </Text>
            ) : null}
        </View>
    );
}

function Chip({
    label,
    active,
    onPress,
    role,
    disabled,
}: {
    label: string;
    active: boolean;
    onPress: () => void;
    role: 'radio' | 'checkbox';
    disabled?: boolean;
}) {
    const c = usePalette();

    return (
        <Pressable
            onPress={() => {
                tap();
                onPress();
            }}
            disabled={disabled}
            accessibilityRole={role}
            accessibilityState={
                role === 'radio'
                    ? { selected: active, disabled }
                    : { checked: active, disabled }
            }
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderRadius: radius.pill,
                backgroundColor: active ? c.flame : c.fill,
                paddingHorizontal: space.lg,
                height: 38,
                opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
            })}
        >
            {role === 'checkbox' && active ? (
                <Ionicons name="checkmark" size={16} color={c.onFlame} />
            ) : null}
            <Text
                style={{
                    ...sf.uiBold,
                    fontSize: 14,
                    color: active ? c.onFlame : c.text,
                }}
            >
                {label}
            </Text>
        </Pressable>
    );
}

export function Chips<T extends string>({
    options,
    value,
    onChange,
    scroll = false,
}: {
    options: { value: T; label: string }[];
    value: T | null;
    onChange: (value: T) => void;
    /** One line that scrolls sideways, edge to edge (filters). */
    scroll?: boolean;
}) {
    const chips = options.map((option) => (
        <Chip
            key={option.value}
            label={option.label}
            active={option.value === value}
            onPress={() => onChange(option.value)}
            role="radio"
        />
    ));

    if (scroll) {
        return (
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginHorizontal: -space.lg, flexGrow: 0 }}
                contentContainerStyle={{
                    gap: space.sm,
                    paddingHorizontal: space.lg,
                }}
            >
                {chips}
            </ScrollView>
        );
    }

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {chips}
        </View>
    );
}

/**
 * Like Chips, but several can be on (e.g. a role's abilities).
 */
export function MultiChips({
    options,
    value,
    onChange,
    disabled = false,
}: {
    options: { value: string; label: string }[];
    value: string[];
    onChange: (value: string[]) => void;
    disabled?: boolean;
}) {
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {options.map((option) => {
                const active = value.includes(option.value);

                return (
                    <Chip
                        key={option.value}
                        label={option.label}
                        active={active}
                        disabled={disabled}
                        role="checkbox"
                        onPress={() =>
                            onChange(
                                active
                                    ? value.filter(
                                          (item) => item !== option.value,
                                      )
                                    : [...value, option.value],
                            )
                        }
                    />
                );
            })}
        </View>
    );
}

/** Pill switcher for 2–4 views (like "Deals · Redeem · Reward"). */
export function Segmented<T extends string>({
    options,
    value,
    onChange,
}: {
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
}) {
    const c = usePalette();

    return (
        <View
            accessibilityRole="tablist"
            style={{
                flexDirection: 'row',
                backgroundColor: c.fill,
                borderRadius: radius.pill,
                padding: 2,
            }}
        >
            {options.map((option) => {
                const active = option.value === value;

                return (
                    <Pressable
                        key={option.value}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                            tap();
                            onChange(option.value);
                        }}
                        style={{
                            flex: 1,
                            alignItems: 'center',
                            justifyContent: 'center',
                            height: 32,
                            paddingHorizontal: space.sm,
                            borderRadius: radius.pill,
                            backgroundColor: active
                                ? c.dark
                                    ? '#636366'
                                    : '#ffffff'
                                : 'transparent',
                            ...(active
                                ? {
                                      boxShadow:
                                          '0 3px 8px rgba(0,0,0,0.12), 0 3px 1px rgba(0,0,0,0.04)',
                                  }
                                : null),
                        }}
                    >
                        <Text
                            numberOfLines={1}
                            style={{
                                ...(active ? sf.uiBold : sf.ui),
                                fontSize: 13,
                                color: c.text,
                            }}
                        >
                            {option.label}
                        </Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

/**
 * Dropdown: a field that opens a bottom sheet with the choices.
 */
export function Select<T extends string>({
    label,
    value,
    options,
    onChange,
    placeholder = 'Pilih',
    error,
}: {
    label: string;
    value: T | null;
    options: { value: T; label: string }[];
    onChange: (value: T) => void;
    placeholder?: string;
    error?: string;
}) {
    const c = usePalette();
    const onCard = useContext(OnCard);
    const [open, setOpen] = useState(false);
    const current = options.find((option) => option.value === value);

    return (
        <View style={{ gap: space.sm }}>
            <Text
                style={[
                    type.label,
                    { color: c.muted, marginLeft: onCard ? 2 : space.lg },
                ]}
            >
                {label}
            </Text>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${current?.label ?? placeholder}`}
                onPress={() => {
                    tap();
                    setOpen(true);
                }}
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: onCard ? c.fill : c.card,
                    borderWidth: 1.5,
                    borderColor: error ? c.cross : 'transparent',
                    borderRadius: radius.field,
                    paddingHorizontal: space.lg,
                    height: 50,
                }}
            >
                <Text
                    style={{
                        flex: 1,
                        ...sf.body,
                        fontSize: 17,
                        color: current ? c.text : c.tertiary,
                    }}
                >
                    {current?.label ?? placeholder}
                </Text>
                <Ionicons name="chevron-expand" size={18} color={c.tertiary} />
            </Pressable>
            {error ? (
                <Text
                    style={{
                        ...sf.body,
                        color: c.cross,
                        fontSize: 14,
                    }}
                >
                    {error}
                </Text>
            ) : null}

            <Modal
                visible={open}
                transparent
                animationType="slide"
                onRequestClose={() => setOpen(false)}
            >
                <Pressable
                    style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.2)' }}
                    onPress={() => setOpen(false)}
                    accessibilityLabel="Tutup"
                />
                <SafeAreaView
                    edges={['bottom']}
                    style={{
                        margin: space.sm,
                        marginTop: 0,
                        borderRadius: 36,
                        paddingTop: space.sm,
                        paddingBottom: space.sm,
                        ...depth(c, 2),
                    }}
                >
                    <SheetGlass />
                    <View
                        style={{
                            alignSelf: 'center',
                            width: 40,
                            height: 5,
                            borderRadius: 3,
                            backgroundColor: c.tertiary,
                            marginBottom: space.md,
                        }}
                    />
                    <Text
                        style={[
                            type.display,
                            {
                                fontSize: 18,
                                color: c.text,
                                paddingHorizontal: space.xl,
                                marginBottom: space.sm,
                            },
                        ]}
                    >
                        {label}
                    </Text>
                    <ScrollView style={{ maxHeight: 420 }}>
                        {options.map((option) => {
                            const active = option.value === value;

                            return (
                                <Pressable
                                    key={option.value}
                                    accessibilityRole="radio"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => {
                                        tap();
                                        onChange(option.value);
                                        setOpen(false);
                                    }}
                                    style={({ pressed }) => ({
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        paddingHorizontal: space.xl,
                                        minHeight: 50,
                                        backgroundColor: pressed
                                            ? c.fill
                                            : 'transparent',
                                    })}
                                >
                                    <Text
                                        style={{
                                            flex: 1,
                                            ...(active ? sf.bodySemi : sf.body),
                                            fontSize: 17,
                                            color: c.text,
                                        }}
                                    >
                                        {option.label}
                                    </Text>
                                    {active ? (
                                        <Ionicons
                                            name="checkmark"
                                            size={22}
                                            color={c.flame}
                                        />
                                    ) : null}
                                </Pressable>
                            );
                        })}
                    </ScrollView>
                </SafeAreaView>
            </Modal>
        </View>
    );
}

export function Notice({
    children,
    tone = 'info',
}: {
    children: ReactNode;
    tone?: 'info' | 'success' | 'error';
}) {
    const c = usePalette();
    const color =
        tone === 'success'
            ? c.success
            : tone === 'error'
              ? c.cross
              : c.flameStrong;
    const background =
        tone === 'success'
            ? c.successSoft
            : tone === 'error'
              ? c.crossSoft
              : c.flameSoft;
    const icon =
        tone === 'success'
            ? 'checkmark-circle'
            : tone === 'error'
              ? 'alert-circle'
              : 'information-circle';

    return (
        <View
            accessibilityRole={tone === 'error' ? 'alert' : undefined}
            style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: space.md,
                backgroundColor: background,
                borderRadius: radius.field + 2,
                padding: space.lg,
            }}
        >
            <Ionicons name={icon} size={22} color={color} />
            <Text
                style={{
                    flex: 1,
                    ...sf.body,
                    color: c.text,
                    fontSize: 15,
                    lineHeight: 21,
                }}
            >
                {children}
            </Text>
        </View>
    );
}

export function Loading() {
    const c = usePalette();

    return (
        <View style={{ padding: space.xxl, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={c.flame} />
        </View>
    );
}

export function ErrorState({
    error,
    onRetry,
}: {
    error: unknown;
    onRetry?: () => void;
}) {
    return (
        <View style={{ gap: space.md }}>
            <Notice tone="error">
                {error instanceof Error ? error.message : 'Terjadi kesalahan.'}
            </Notice>
            {onRetry ? (
                <Button title="Coba lagi" variant="outline" onPress={onRetry} />
            ) : null}
        </View>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    const c = usePalette();

    return (
        <View
            style={{
                paddingVertical: space.xxl,
                alignItems: 'center',
                gap: space.md,
            }}
        >
            <View
                style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    backgroundColor: c.flameSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Ionicons
                    name="sparkles-outline"
                    size={24}
                    color={c.flameStrong}
                />
            </View>
            <Text
                style={{
                    ...sf.body,
                    fontSize: 16,
                    color: c.muted,
                    textAlign: 'center',
                }}
            >
                {children}
            </Text>
        </View>
    );
}

// Rows inside a MenuList draw as plain rows, the list draws the group.
const InGroup = createContext(false);

/** iOS inset grouped list: footnote header, white group, hairlines. */
export function MenuList({
    title,
    footer,
    inset = ROW_TEXT_INSET,
    children,
}: {
    title?: string;
    footer?: string;
    /** Where separators start (default: after the row icon). */
    inset?: number;
    children: ReactNode;
}) {
    const c = usePalette();
    const rows = Children.toArray(children).filter(isValidElement);

    return (
        <View style={{ gap: 7 }}>
            {title ? (
                <Text
                    style={[
                        type.label,
                        { color: c.muted, marginLeft: space.lg },
                    ]}
                >
                    {title}
                </Text>
            ) : null}
            <View
                style={{
                    backgroundColor: c.card,
                    borderRadius: radius.card,
                    overflow: 'hidden',
                }}
            >
                <InGroup.Provider value={true}>
                    {rows.map((row, index) => (
                        <Fragment key={row.key ?? index}>
                            {index > 0 ? (
                                <View
                                    style={{
                                        height: StyleSheet.hairlineWidth,
                                        backgroundColor: c.border,
                                        marginLeft: inset,
                                    }}
                                />
                            ) : null}
                            {row}
                        </Fragment>
                    ))}
                </InGroup.Provider>
            </View>
            {footer ? (
                <Text
                    style={{
                        ...sf.body,
                        fontSize: 13,
                        lineHeight: 18,
                        color: c.muted,
                        marginHorizontal: space.lg,
                    }}
                >
                    {footer}
                </Text>
            ) : null}
        </View>
    );
}

// Separators start where the row's text starts (after the icon).
const ROW_TEXT_INSET = space.lg + 30 + space.md;

/**
 * One row of a MenuList (iOS settings row): icon square, title, optional
 * detail under it, and a chevron. `last` is kept for older callers.
 */
export function MenuItem({
    icon,
    eyebrow,
    eyebrowColor,
    title,
    detail,
    value,
    onPress,
    tone = 'flame',
    danger,
    accessory,
    thumb,
}: {
    /** Leave out for a text-only row (then pass `inset` to the list). */
    icon?: keyof typeof Ionicons.glyphMap;
    /** Small caps line above the title (a category or a status). */
    eyebrow?: string;
    eyebrowColor?: string;
    title: string;
    detail?: string;
    /** Short value on the right, like iOS "Aktif". */
    value?: string;
    /** Leave out for a row that only shows something (no chevron). */
    onPress?: () => void;
    /** Small control before the chevron (e.g. an edit button). */
    accessory?: ReactNode;
    /** Picture in place of the icon (a poster or a cover). */
    thumb?: string | null;
    tone?: Exclude<Tone, 'plain'>;
    danger?: boolean;
    last?: boolean;
}) {
    const c = usePalette();
    const grouped = useContext(InGroup);

    return (
        <Pressable
            accessibilityRole={onPress ? 'button' : undefined}
            accessibilityLabel={title}
            disabled={!onPress}
            onPress={() => {
                tap();
                onPress?.();
            }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                minHeight: detail || eyebrow ? 64 : 52,
                paddingHorizontal: space.lg,
                paddingVertical: space.sm,
                backgroundColor: pressed ? c.pressed : c.card,
                ...(grouped ? null : { borderRadius: radius.card }),
            })}
        >
            {thumb ? (
                <Image
                    source={thumb}
                    style={{ width: 52, height: 52, borderRadius: 10 }}
                    contentFit="cover"
                />
            ) : icon ? (
                <IconOrb icon={icon} tone={danger ? 'danger' : tone} />
            ) : null}
            <View style={{ flex: 1, gap: 1 }}>
                {eyebrow ? (
                    <Text
                        style={[
                            type.label,
                            {
                                fontSize: 12,
                                color: eyebrowColor ?? c.flameStrong,
                            },
                        ]}
                    >
                        {eyebrow}
                    </Text>
                ) : null}
                <Text
                    style={{
                        ...sf.body,
                        fontSize: 17,
                        letterSpacing: -0.4,
                        color: danger ? c.cross : c.text,
                    }}
                >
                    {title}
                </Text>
                {detail ? (
                    <Text
                        style={{
                            ...sf.body,
                            fontSize: 15,
                            lineHeight: 19,
                            color: c.muted,
                        }}
                    >
                        {detail}
                    </Text>
                ) : null}
            </View>
            {value ? (
                <Text style={{ ...sf.body, fontSize: 17, color: c.muted }}>
                    {value}
                </Text>
            ) : null}
            {accessory}
            {danger || !onPress ? null : (
                <Ionicons name="chevron-forward" size={18} color={c.tertiary} />
            )}
        </Pressable>
    );
}

/** Liquid glass filling a sheet or menu that floats over the page. */
export function SheetGlass({ radius: corner = 36 }: { radius?: number }) {
    const c = usePalette();

    return (
        <View
            pointerEvents="none"
            style={[
                StyleSheet.absoluteFill,
                { borderRadius: corner, overflow: 'hidden' },
            ]}
        >
            <BlurView
                intensity={100}
                tint={c.dark ? 'systemUltraThinMaterialDark' : 'default'}
                experimentalBlurMethod="dimezisBlurView"
                style={StyleSheet.absoluteFill}
            />
            <View
                style={[
                    StyleSheet.absoluteFill,
                    {
                        backgroundColor: c.dark
                            ? 'rgba(30,30,34,0.55)'
                            : 'rgba(255,255,255,0.6)',
                    },
                ]}
            />
            <GlassEdges radius={corner} />
        </View>
    );
}

/**
 * A line of data in a MenuList (iOS settings style): label on the left,
 * value on the right in grey. Long values wrap under the label.
 */
export function InfoRow({
    label,
    value,
    stacked,
}: {
    label: string;
    value?: string | number | null;
    /** Put the value under the label (for long text like an address). */
    stacked?: boolean;
}) {
    const c = usePalette();
    const shown =
        value === null || value === undefined || value === ''
            ? '–'
            : String(value);

    return (
        <View
            style={{
                flexDirection: stacked ? 'column' : 'row',
                alignItems: stacked ? 'stretch' : 'center',
                gap: stacked ? 2 : space.md,
                minHeight: 48,
                justifyContent: 'center',
                paddingHorizontal: space.lg,
                paddingVertical: space.sm + 3,
                backgroundColor: c.card,
            }}
        >
            <Text
                style={{
                    ...sf.body,
                    fontSize: stacked ? 15 : 17,
                    letterSpacing: -0.4,
                    color: stacked ? c.muted : c.text,
                }}
            >
                {label}
            </Text>
            <Text
                selectable
                style={{
                    ...sf.body,
                    flex: stacked ? undefined : 1,
                    fontSize: 17,
                    letterSpacing: -0.4,
                    textAlign: stacked ? 'left' : 'right',
                    color: stacked ? c.text : c.muted,
                }}
            >
                {shown}
            </Text>
        </View>
    );
}

/** Month (or week) switcher: round arrows around the period's name. */
export function MonthBar({
    label,
    onPrevious,
    onNext,
}: {
    label: string;
    onPrevious?: () => void;
    onNext?: () => void;
}) {
    const c = usePalette();
    const arrow = (
        name: 'chevron-back' | 'chevron-forward',
        onPress: (() => void) | undefined,
        a11y: string,
    ) => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={a11y}
            disabled={!onPress}
            hitSlop={8}
            onPress={() => {
                tap();
                onPress?.();
            }}
            style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: pressed ? c.pressed : c.card,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: onPress ? 1 : 0.35,
            })}
        >
            <Ionicons name={name} size={20} color={c.flame} />
        </Pressable>
    );

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
            }}
        >
            {arrow('chevron-back', onPrevious, 'Sebelumnya')}
            <Text
                style={{
                    ...sf.display,
                    flex: 1,
                    textAlign: 'center',
                    fontSize: 20,
                    letterSpacing: -0.4,
                    color: c.text,
                }}
            >
                {label}
            </Text>
            {arrow('chevron-forward', onNext, 'Berikutnya')}
        </View>
    );
}

/** Small tinted icon button for the end of a list row. */
export function RowIcon({
    icon,
    label,
    onPress,
    disabled,
    color,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    onPress: () => void;
    disabled?: boolean;
    color?: string;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            disabled={disabled}
            hitSlop={8}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                opacity: disabled ? 0.25 : pressed ? 0.5 : 1,
            })}
        >
            <Ionicons name={icon} size={20} color={color ?? c.flame} />
        </Pressable>
    );
}

/**
 * Action row at the bottom of a card: a hairline, the actions on the left
 * and a trash icon on the right, all on one line.
 */
export function CardActions({
    children,
    onDelete,
    deleteLabel = 'Hapus',
}: {
    children?: ReactNode;
    onDelete?: () => void;
    deleteLabel?: string;
}) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                marginTop: space.xs,
                paddingTop: space.md,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: c.border,
            }}
        >
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ flex: 1 }}
                contentContainerStyle={{ gap: space.sm }}
            >
                {children}
            </ScrollView>
            {onDelete ? (
                <TrashButton label={deleteLabel} onPress={onDelete} />
            ) : null}
        </View>
    );
}

/** Red trash icon for the end of a list row. */
export function TrashButton({
    label,
    onPress,
}: {
    label: string;
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={10}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
            <Ionicons name="trash-outline" size={20} color={c.cross} />
        </Pressable>
    );
}

/** Batal and Simpan side by side under a form. */
export function FormButtons({
    onCancel,
    onSave,
    busy,
    saveTitle = 'Simpan',
}: {
    onCancel?: () => void;
    onSave: () => void;
    busy?: boolean;
    saveTitle?: string;
}) {
    return (
        <View
            style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}
        >
            {onCancel ? (
                <View style={{ flex: 1 }}>
                    <Button
                        title="Batal"
                        variant="outline"
                        onPress={onCancel}
                    />
                </View>
            ) : null}
            <View style={{ flex: 1 }}>
                <Button title={saveTitle} loading={busy} onPress={onSave} />
            </View>
        </View>
    );
}

/** On/off setting with a label and an optional hint. */
export function Toggle({
    label,
    hint,
    value,
    onChange,
}: {
    label: string;
    hint?: string;
    value: boolean;
    onChange: (value: boolean) => void;
}) {
    const c = usePalette();
    const onCard = useContext(OnCard);

    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                backgroundColor: c.card,
                borderRadius: radius.card,
                minHeight: 52,
                paddingHorizontal: onCard ? 0 : space.lg,
                paddingVertical: space.sm + 2,
            }}
        >
            <View style={{ flex: 1, gap: 2 }}>
                <Text
                    style={{
                        ...sf.body,
                        fontSize: 17,
                        letterSpacing: -0.4,
                        color: c.text,
                    }}
                >
                    {label}
                </Text>
                {hint ? (
                    <Text
                        style={{
                            ...sf.body,
                            fontSize: 13,
                            color: c.muted,
                        }}
                    >
                        {hint}
                    </Text>
                ) : null}
            </View>
            <Switch
                value={value}
                onValueChange={(next) => {
                    tap();
                    onChange(next);
                }}
                trackColor={{ true: '#34c759', false: c.fill }}
                thumbColor="#ffffff"
                // react-native-web colours the thumb with this one.
                {...{ activeThumbColor: '#ffffff' }}
                ios_backgroundColor={c.fill}
                accessibilityLabel={label}
            />
        </View>
    );
}

/** Small rounded status label. */
export function Pill({
    children,
    tone = 'flame',
}: {
    children: ReactNode;
    tone?: 'flame' | 'success' | 'muted' | 'danger' | 'sky' | 'iris';
}) {
    const c = usePalette();
    const [color, background] = {
        flame: [c.flameStrong, c.flameSoft],
        success: [c.success, c.successSoft],
        muted: [c.muted, c.fill],
        danger: [c.cross, c.crossSoft],
        sky: [c.sky, c.skySoft],
        iris: [c.iris, c.irisSoft],
    }[tone];

    return (
        <View
            style={{
                backgroundColor: background,
                borderRadius: radius.pill,
                paddingHorizontal: 10,
                paddingVertical: 4,
                alignSelf: 'flex-start',
            }}
        >
            <Text style={{ ...sf.uiBold, fontSize: 11, color }}>
                {children}
            </Text>
        </View>
    );
}

/** Round icon button for a screen header (e.g. "+ new"). */
export function HeaderButton({
    icon,
    label,
    onPress,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={8}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: c.fill,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
            })}
        >
            <Ionicons name={icon} size={24} color={c.flame} />
        </Pressable>
    );
}

/** Row of small actions under a card. */
export function Actions({ children }: { children: ReactNode }) {
    return (
        <View
            style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: space.sm,
                marginTop: space.xs,
            }}
        >
            {children}
        </View>
    );
}

/** Round picture or initials of a person. */
export function Avatar({
    name,
    uri,
    headers,
    size = 44,
    tone = 'flame',
}: {
    name: string;
    uri?: string | null;
    headers?: Record<string, string>;
    size?: number;
    tone?: Exclude<Tone, 'plain'>;
}) {
    const c = usePalette();
    const initials = name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('');

    if (uri) {
        return (
            <Image
                source={{ uri, headers }}
                style={{ width: size, height: size, borderRadius: size / 2 }}
                contentFit="cover"
            />
        );
    }

    return (
        <View
            style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: tint(c, tone),
                alignItems: 'center',
                justifyContent: 'center',
            }}
        >
            <Text
                style={{
                    ...sf.display,
                    fontSize: size * 0.38,
                    color: c.text,
                }}
            >
                {initials || '?'}
            </Text>
        </View>
    );
}

/** Small number tile, like an iOS widget: big number, caption. */
export function Stat({
    value,
    label,
    tone = 'flame',
    onPress,
}: {
    value: number | string;
    label: string;
    tone?: Exclude<Tone, 'plain'>;
    onPress?: () => void;
}) {
    const c = usePalette();

    return (
        <Glass
            onPress={onPress}
            label={label}
            style={{ flex: 1, padding: space.lg, gap: 2 }}
        >
            <Text
                style={{
                    ...sf.display,
                    fontSize: 28,
                    letterSpacing: -0.6,
                    color: toneColor(c, tone),
                }}
            >
                {value}
            </Text>
            <Text style={{ ...sf.body, fontSize: 15, color: c.muted }}>
                {label}
            </Text>
        </Glass>
    );
}

function toneColor(c: Palette, tone: Exclude<Tone, 'plain'>): string {
    return {
        flame: c.flame,
        gold: c.gold,
        iris: c.iris,
        sky: c.sky,
        success: c.success,
    }[tone];
}

// Many faint rings read as one soft light (no blur needed).
const RINGS = Array.from({ length: 14 }, (_, i) => 1 - i * 0.065);

/**
 * Top of a tab: big title and the round gear to Pengaturan (or a close
 * button for screens opened on top of the app, like Pelayanan saya).
 */
export function PageTop({
    title,
    subtitle,
    close,
}: {
    title: string;
    subtitle?: string;
    close?: boolean;
}) {
    return (
        <TopBar
            title={title}
            subtitle={subtitle}
            actions={[
                close
                    ? {
                          icon: 'close',
                          label: 'Tutup',
                          onPress: () =>
                              router.canGoBack()
                                  ? router.back()
                                  : router.replace('/'),
                      }
                    : {
                          icon: 'settings-outline',
                          label: 'Pengaturan',
                          onPress: () => router.push('/pengaturan'),
                      },
            ]}
        />
    );
}

/** Safe-area top padding for lists that are not inside a Screen. */
export function useTopInset(): number {
    return useSafeAreaInsets().top;
}

/**
 * Quiet "Kembali" at the bottom of a form screen (Masuk, Daftar): the
 * previous screen, else the given fallback.
 */
export function BackButton({
    onPress,
    label = 'Kembali',
}: {
    onPress?: () => void;
    label?: string;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            hitSlop={8}
            onPress={() => {
                tap();

                if (onPress) {
                    onPress();
                } else if (router.canGoBack()) {
                    router.back();
                } else {
                    router.replace('/');
                }
            }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: space.xs,
                alignSelf: 'center',
                height: 48,
                paddingHorizontal: space.lg,
                marginTop: space.sm,
                borderRadius: radius.pill,
                backgroundColor: pressed ? c.fill : 'transparent',
            })}
        >
            <Ionicons name="arrow-back" size={18} color={c.muted} />
            <Text
                style={{
                    ...sf.uiBold,
                    fontSize: 15,
                    color: c.muted,
                }}
            >
                {label}
            </Text>
        </Pressable>
    );
}
