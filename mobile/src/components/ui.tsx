import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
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
    useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { useAppConfig } from '@/lib/config';

import { GlassBackdrop, GlassPane, glassShadow } from './glass';
import { Sheet } from './sheet';
import { useTabBarInset } from './tab-inset';
import { tap } from './tap';
import { TopActions } from './top-bar';

import {
    sf,
    type Palette,
    ember,
    radius,
    space,
    type,
    usePalette as usePagePalette,
} from '@/theme';

export { tap };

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
    const pane = overlay ? <GlassPane radius={corner} dense /> : null;
    const base = (pressed: boolean): ViewStyle => ({
        borderRadius: corner,
        ...(overlay
            ? glassShadow(c)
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

/**
 * Faint warm and cool light at the top of every page, as on the website's
 * admin pages, so the glass above it has something to show.
 */
function PageLight() {
    const c = usePalette();
    const k = c.dark ? 1 : 0.75;

    return (
        <View
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 360 }}
        >
            <LinearGradient
                colors={[`rgba(249,115,22,${0.17 * k})`, 'rgba(249,115,22,0)']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.62, y: 0.8 }}
                style={StyleSheet.absoluteFill}
            />
            <LinearGradient
                colors={[`rgba(124,92,246,${0.13 * k})`, 'rgba(124,92,246,0)']}
                start={{ x: 1, y: 0 }}
                end={{ x: 0.42, y: 0.72 }}
                style={StyleSheet.absoluteFill}
            />
        </View>
    );
}

/** Page of a screen built on a list; `top` adds the floating buttons. */
export function Backdrop({
    children,
    top,
}: {
    children: ReactNode;
    top?: boolean;
}) {
    const c = usePalette();

    return (
        <View style={{ flex: 1, backgroundColor: c.background }}>
            <GlassBackdrop>
                <View style={{ flex: 1, backgroundColor: c.background }}>
                    <PageLight />
                    {children}
                </View>
            </GlassBackdrop>
            {top ? <TopActions /> : null}
        </View>
    );
}

/**
 * Icon of a row: one colour on a quiet tile, so the shape carries the
 * meaning. Red only for something that deletes or signs out.
 */
export function IconOrb({
    icon,
    danger,
    size = 34,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    danger?: boolean;
    size?: number;
    /** Kept for older callers; icons have one colour now. */
    tone?: Exclude<Tone, 'plain'>;
}) {
    const c = usePalette();

    return (
        <View
            style={{
                width: size,
                height: size,
                borderRadius: size * 0.3,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: danger ? c.crossSoft : c.fill,
            }}
        >
            <Ionicons
                name={icon}
                size={Math.round(size * 0.56)}
                color={danger ? c.cross : c.text}
            />
        </View>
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
    /** Main page: large title in the page, floating buttons beside it. */
    top?: boolean;
}) {
    const c = usePalette();
    const inset = useTabBarInset();
    const headerTop = useContentTop();
    const insets = useSafeAreaInsets();

    return (
        <Backdrop top={top}>
            <ScrollView
                scrollIndicatorInsets={{ bottom: inset }}
                contentContainerStyle={{
                    paddingHorizontal: padded ? space.lg : 0,
                    paddingTop: top
                        ? insets.top + space.xs
                        : headerTop + (padded ? space.md : 0),
                    paddingBottom: space.xxl + (inset || insets.bottom),
                    gap: space.lg + 4,
                }}
                refreshControl={
                    onRefresh ? (
                        <RefreshControl
                            refreshing={!!refreshing}
                            onRefresh={onRefresh}
                            tintColor={c.muted}
                            colors={[c.flame]}
                            progressViewOffset={top ? insets.top : headerTop}
                        />
                    ) : undefined
                }
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
            >
                {children}
            </ScrollView>
        </Backdrop>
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
        <Text style={[type.label, { color: color ?? c.muted }]}>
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

/** The church's logo from Admin, else GGP Elim's flame. */
export function FlameMark({ size = 20 }: { size?: number }) {
    const logo = useAppConfig().data?.logoUrl;

    return (
        <Image
            source={logo ?? require('../../assets/splash-icon.png')}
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
                minHeight: size === 'sm' ? 36 : 50,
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
                            size === 'sm' && { fontSize: 14, letterSpacing: -0.1 },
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
                style={{
                    ...sf.ui,
                    fontSize: 14,
                    letterSpacing: -0.1,
                    color: c.text,
                    marginLeft: 2,
                }}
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

/** One line of a list of choices, with a check when it is on. */
function ChoiceRow({
    label,
    detail,
    active,
    first,
    disabled,
    role,
    onPress,
}: {
    label: string;
    detail?: string;
    active: boolean;
    first: boolean;
    disabled?: boolean;
    role: 'radio' | 'checkbox';
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole={role}
            accessibilityState={
                role === 'radio'
                    ? { selected: active, disabled }
                    : { checked: active, disabled }
            }
            disabled={disabled}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                minHeight: 50,
                paddingHorizontal: space.lg,
                paddingVertical: space.sm + 2,
                borderTopWidth: first ? 0 : StyleSheet.hairlineWidth,
                borderTopColor: c.border,
                backgroundColor: pressed ? c.pressed : 'transparent',
            })}
        >
            <View style={{ flex: 1, gap: 1 }}>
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
                {detail ? (
                    <Text
                        style={{ ...sf.body, fontSize: 14, color: c.muted }}
                    >
                        {detail}
                    </Text>
                ) : null}
            </View>
            {role === 'checkbox' ? (
                <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={24}
                    color={active ? c.flame : c.tertiary}
                />
            ) : active ? (
                <Ionicons name="checkmark" size={22} color={c.flame} />
            ) : null}
        </Pressable>
    );
}

/** List of things that can each be on or off (e.g. a role's rights). */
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
    const c = usePalette();
    const onCard = useContext(OnCard);

    return (
        <View
            style={{
                borderRadius: radius.field + 4,
                overflow: 'hidden',
                backgroundColor: onCard ? c.fill : c.card,
            }}
        >
            {options.map((option, index) => (
                <ChoiceRow
                    key={option.value}
                    label={option.label}
                    active={value.includes(option.value)}
                    first={index === 0}
                    disabled={disabled}
                    role="checkbox"
                    onPress={() =>
                        onChange(
                            value.includes(option.value)
                                ? value.filter((item) => item !== option.value)
                                : [...value, option.value],
                        )
                    }
                />
            ))}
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
    empty = 'Belum ada pilihan.',
}: {
    label: string;
    value: T | null;
    options: { value: T; label: string; detail?: string }[];
    onChange: (value: T) => void;
    placeholder?: string;
    error?: string;
    /** Shown in the sheet when there is nothing to choose. */
    empty?: string;
}) {
    const c = usePalette();
    const onCard = useContext(OnCard);
    const [open, setOpen] = useState(false);
    const current = options.find((option) => option.value === value);

    return (
        <View style={{ gap: space.sm }}>
            <Text
                style={{
                    ...sf.ui,
                    fontSize: 14,
                    letterSpacing: -0.1,
                    color: c.text,
                    marginLeft: 2,
                }}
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
                        color: current ? c.text : c.muted,
                    }}
                >
                    {current?.label ?? placeholder}
                </Text>
                <Ionicons name="chevron-down" size={18} color={c.muted} />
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

            <Sheet open={open} onClose={() => setOpen(false)} title={label}>
                {options.length === 0 ? (
                    <Empty>{empty}</Empty>
                ) : (
                    <View
                        style={{
                            borderRadius: 22,
                            overflow: 'hidden',
                            backgroundColor: c.card,
                        }}
                    >
                        {options.map((option, index) => (
                            <ChoiceRow
                                key={option.value}
                                label={option.label}
                                detail={option.detail}
                                active={option.value === value}
                                first={index === 0}
                                role="radio"
                                onPress={() => {
                                    onChange(option.value);
                                    setOpen(false);
                                }}
                            />
                        ))}
                    </View>
                )}
            </Sheet>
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

export function Empty({
    children,
    icon = 'file-tray-outline',
}: {
    children: ReactNode;
    icon?: keyof typeof Ionicons.glyphMap;
}) {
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
                    backgroundColor: c.fill,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <Ionicons name={icon} size={24} color={c.muted} />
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
                    accessibilityRole="header"
                    style={{
                        ...sf.uiBold,
                        fontSize: 15,
                        letterSpacing: -0.2,
                        color: c.muted,
                        marginLeft: space.lg,
                    }}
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
const ROW_TEXT_INSET = space.lg + 34 + space.md;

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
                <IconOrb icon={icon} danger={danger} />
            ) : null}
            <View style={{ flex: 1, gap: 1 }}>
                {eyebrow ? (
                    <Text
                        style={[
                            type.label,
                            {
                                fontSize: 12,
                                color: eyebrowColor ?? c.muted,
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
            <Ionicons name={name} size={20} color={c.text} />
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

/** Round glass button for the right side of a header (e.g. add). */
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
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
                ...glassShadow(c),
            })}
        >
            <GlassPane radius={22} />
            <Ionicons name={icon} size={22} color={c.text} />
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
                    color: c.text,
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

// Many faint rings read as one soft light (no blur needed).
const RINGS = Array.from({ length: 14 }, (_, i) => 1 - i * 0.065);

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
