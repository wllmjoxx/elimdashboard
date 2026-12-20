import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { type ReactNode, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    type TextInputProps,
    View,
    type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isIOS, radius, space, type, usePalette } from '@/theme';

// Building blocks that look like the phone's own apps: iOS grouped cards,
// filled buttons and a light tap feel on iPhone; Material 3 cards, pill
// buttons, outlined fields and ripples on Android.

/** Light tap feedback on iPhone, like system controls. */
export function tap() {
    if (isIOS) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
}

export function Screen({
    children,
    refreshing,
    onRefresh,
    padded = true,
}: {
    children: ReactNode;
    refreshing?: boolean;
    onRefresh?: () => void;
    padded?: boolean;
}) {
    const c = usePalette();

    return (
        <SafeAreaView
            edges={['left', 'right']}
            style={{ flex: 1, backgroundColor: c.background }}
        >
            <ScrollView
                contentInsetAdjustmentBehavior="automatic"
                contentContainerStyle={{
                    padding: padded ? space.lg : 0,
                    paddingBottom: space.xxl,
                    gap: space.lg,
                }}
                refreshControl={
                    onRefresh ? (
                        <RefreshControl
                            refreshing={!!refreshing}
                            onRefresh={onRefresh}
                            tintColor={isIOS ? undefined : c.flame}
                            colors={[c.flame]}
                            progressBackgroundColor={c.card}
                        />
                    ) : undefined
                }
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
        <Text style={[type.label, { color: color ?? c.flame }]}>
            {children}
        </Text>
    );
}

export function Heading({
    children,
    size = 26,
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
                    lineHeight: Math.round(size * 1.22),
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
    size = isIOS ? 17 : 16,
}: {
    children: ReactNode;
    muted?: boolean;
    size?: number;
}) {
    const c = usePalette();

    return (
        <Text
            style={{
                fontSize: size,
                lineHeight: Math.round(size * 1.4),
                color: muted ? c.muted : c.text,
                letterSpacing: isIOS ? -0.2 : 0.25,
            }}
        >
            {children}
        </Text>
    );
}

/**
 * Card: an inset grouped cell on iOS (grey highlight when tapped), a
 * Material filled card with ripple on Android.
 */
export function Panel({
    children,
    onPress,
    style,
}: {
    children: ReactNode;
    onPress?: () => void;
    style?: ViewStyle;
}) {
    const c = usePalette();
    const panel: ViewStyle = {
        backgroundColor: c.card,
        borderRadius: radius.card,
        overflow: 'hidden',
        padding: space.lg,
        gap: space.sm - 2,
        // A highlight color passed by a screen draws a thin outline.
        borderWidth: style?.borderColor ? 1.5 : 0,
        ...style,
    };

    if (!onPress) {
        return <View style={panel}>{children}</View>;
    }

    return (
        <Pressable
            onPress={onPress}
            android_ripple={{ color: c.pressed }}
            style={({ pressed }) => [
                panel,
                isIOS && pressed && { backgroundColor: c.pressed },
            ]}
            accessibilityRole="button"
        >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, gap: space.sm - 2 }}>{children}</View>
                {isIOS ? (
                    <Ionicons
                        name="chevron-forward"
                        size={17}
                        color={c.border}
                        style={{ marginLeft: space.sm }}
                    />
                ) : null}
            </View>
        </Pressable>
    );
}

/**
 * Highlighted card in the church's dark color, for a welcome or an important
 * call to action.
 */
export function Band({ children }: { children: ReactNode }) {
    const c = usePalette();

    return (
        <View
            style={{
                backgroundColor: c.band,
                borderRadius: radius.card,
                padding: space.xl,
                gap: space.md,
            }}
        >
            {children}
        </View>
    );
}

/**
 * Button: iOS filled / grey ("tinted") button with a light tap; Material 3
 * filled / outlined pill with ripple on Android.
 */
export function Button({
    title,
    onPress,
    variant = 'primary',
    loading,
    disabled,
}: {
    title: string;
    onPress: () => void;
    variant?: 'primary' | 'outline' | 'danger';
    loading?: boolean;
    disabled?: boolean;
}) {
    const c = usePalette();
    const filled = variant === 'primary';
    const tint = variant === 'danger' ? c.cross : c.flame;
    const background = filled ? c.flame : isIOS ? c.fill : 'transparent';
    const foreground = filled ? c.onFlame : tint;

    return (
        <View
            style={{
                borderRadius: radius.control,
                overflow: 'hidden',
                opacity: disabled ? 0.4 : 1,
            }}
        >
            <Pressable
                onPress={() => {
                    tap();
                    onPress();
                }}
                disabled={disabled || loading}
                accessibilityRole="button"
                accessibilityState={{ disabled: disabled || loading }}
                android_ripple={{
                    color: filled ? 'rgba(255,255,255,0.25)' : c.pressed,
                }}
                style={({ pressed }) => ({
                    backgroundColor: background,
                    borderWidth: !isIOS && !filled ? 1 : 0,
                    borderColor: c.border,
                    borderRadius: radius.control,
                    minHeight: isIOS ? 50 : 48,
                    paddingHorizontal: space.xl,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isIOS && pressed ? 0.6 : 1,
                })}
            >
                {loading ? (
                    <ActivityIndicator color={foreground} />
                ) : (
                    <Text style={[type.button, { color: foreground }]}>
                        {title}
                    </Text>
                )}
            </Pressable>
        </View>
    );
}

/**
 * Text field: rounded grey-free field on iOS, Material outlined field (the
 * outline turns orange while typing) on Android.
 */
export function Field({
    label,
    error,
    hint,
    ...input
}: TextInputProps & { label: string; error?: string; hint?: string }) {
    const c = usePalette();
    const [focused, setFocused] = useState(false);
    const outline = error ? c.cross : focused ? c.flame : c.border;

    return (
        <View style={{ gap: space.xs + 2 }}>
            <Text
                style={{
                    color: error ? c.cross : focused ? c.flame : c.muted,
                    fontSize: isIOS ? 13 : 12,
                    fontWeight: isIOS ? '400' : '500',
                    marginLeft: isIOS ? space.md : 0,
                    letterSpacing: isIOS ? -0.08 : 0.4,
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
                    backgroundColor: isIOS ? c.card : 'transparent',
                    borderRadius: radius.field,
                    borderWidth: isIOS ? (error ? 1 : 0) : focused ? 2 : 1,
                    borderColor: outline,
                    color: c.text,
                    paddingHorizontal: space.lg - (!isIOS && focused ? 1 : 0),
                    paddingVertical: isIOS ? 12 : 14,
                    fontSize: isIOS ? 17 : 16,
                    minHeight: input.multiline ? 120 : undefined,
                    textAlignVertical: input.multiline ? 'top' : 'center',
                }}
            />
            {error ? (
                <Text
                    style={{
                        color: c.cross,
                        fontSize: 13,
                        marginLeft: isIOS ? space.md : space.lg,
                    }}
                >
                    {error}
                </Text>
            ) : null}
            {hint && !error ? (
                <Text
                    style={{
                        color: c.muted,
                        fontSize: 13,
                        marginLeft: isIOS ? space.md : space.lg,
                    }}
                >
                    {hint}
                </Text>
            ) : null}
        </View>
    );
}

/** One chip of a choice group; see Chips and MultiChips. */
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

    // iOS: capsules, filled orange when on. Android: Material filter chips
    // with a check mark when on.
    const background = active
        ? isIOS
            ? c.flame
            : c.fill
        : isIOS
          ? c.fill
          : 'transparent';
    const foreground = active ? (isIOS ? c.onFlame : c.text) : c.text;

    return (
        <View style={{ borderRadius: radius.chip, overflow: 'hidden' }}>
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
                android_ripple={{ color: c.pressed }}
                style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    backgroundColor: background,
                    borderRadius: radius.chip,
                    borderWidth: isIOS || active ? 0 : 1,
                    borderColor: c.border,
                    paddingHorizontal: isIOS ? 14 : active ? 12 : 16,
                    height: isIOS ? 34 : 32,
                    opacity: disabled ? 0.5 : isIOS && pressed ? 0.6 : 1,
                })}
            >
                {!isIOS && active ? (
                    <Ionicons name="checkmark" size={18} color={c.text} />
                ) : null}
                <Text
                    style={{
                        color: foreground,
                        fontSize: isIOS ? 15 : 14,
                        fontWeight: isIOS ? (active ? '600' : '400') : '500',
                    }}
                >
                    {label}
                </Text>
            </Pressable>
        </View>
    );
}

export function Chips<T extends string>({
    options,
    value,
    onChange,
}: {
    options: { value: T; label: string }[];
    value: T | null;
    onChange: (value: T) => void;
}) {
    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {options.map((option) => (
                <Chip
                    key={option.value}
                    label={option.label}
                    active={option.value === value}
                    onPress={() => onChange(option.value)}
                    role="radio"
                />
            ))}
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

export function Notice({
    children,
    tone = 'info',
}: {
    children: ReactNode;
    tone?: 'info' | 'success' | 'error';
}) {
    const c = usePalette();
    const color =
        tone === 'success' ? c.success : tone === 'error' ? c.cross : c.flame;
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
                gap: space.md,
                backgroundColor: c.card,
                borderRadius: radius.card,
                padding: space.lg,
            }}
        >
            <Ionicons name={icon} size={22} color={color} />
            <Text
                style={{
                    flex: 1,
                    color: c.text,
                    fontSize: isIOS ? 15 : 14,
                    lineHeight: isIOS ? 20 : 20,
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
            <ActivityIndicator
                size="large"
                color={isIOS ? undefined : c.flame}
            />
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
        <View style={{ paddingVertical: space.xxl, alignItems: 'center' }}>
            <Text
                style={{
                    color: c.muted,
                    fontSize: isIOS ? 17 : 16,
                    textAlign: 'center',
                }}
            >
                {children}
            </Text>
        </View>
    );
}
