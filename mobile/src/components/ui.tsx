import type { ReactNode } from 'react';
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    type TextInputProps,
    View,
    type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { space, type, usePalette } from '@/theme';

// Building blocks in the look of the public site: hairline panels instead of
// glass, square buttons, heavy headings and wide uppercase labels.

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
                            tintColor={c.flame}
                        />
                    ) : undefined
                }
                keyboardShouldPersistTaps="handled"
            >
                {children}
            </ScrollView>
        </SafeAreaView>
    );
}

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
            style={[
                type.display,
                {
                    fontSize: size,
                    lineHeight: size * 1.1,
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
    size = 15,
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
                lineHeight: size * 1.55,
                color: muted ? c.muted : c.text,
            }}
        >
            {children}
        </Text>
    );
}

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
        borderColor: c.border,
        borderWidth: StyleSheet.hairlineWidth,
        padding: space.lg,
        gap: space.sm,
        ...style,
    };

    if (!onPress) {
        return <View style={panel}>{children}</View>;
    }

    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => [panel, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
        >
            {children}
        </Pressable>
    );
}

/**
 * Dark "ember" band used for the hero and key calls to action.
 */
export function Band({ children }: { children: ReactNode }) {
    const c = usePalette();

    return (
        <View
            style={{
                backgroundColor: c.band,
                padding: space.xl,
                gap: space.md,
                borderLeftWidth: 4,
                borderLeftColor: c.flame,
            }}
        >
            {children}
        </View>
    );
}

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
    const background =
        variant === 'primary'
            ? c.flame
            : variant === 'danger'
              ? c.cross
              : 'transparent';
    const foreground = variant === 'outline' ? c.text : '#ffffff';

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled || loading}
            accessibilityRole="button"
            style={({ pressed }) => ({
                backgroundColor: background,
                borderWidth: variant === 'outline' ? 1 : 0,
                borderColor: c.border,
                paddingVertical: 14,
                paddingHorizontal: space.lg,
                alignItems: 'center',
                opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
            })}
        >
            {loading ? (
                <ActivityIndicator color={foreground} />
            ) : (
                <Text style={[type.label, { fontSize: 13, color: foreground }]}>
                    {title}
                </Text>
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

    return (
        <View style={{ gap: space.xs }}>
            <Text style={[type.label, { color: c.muted }]}>{label}</Text>
            <TextInput
                placeholderTextColor={c.muted}
                {...input}
                style={{
                    borderWidth: 1,
                    borderColor: error ? c.cross : c.border,
                    backgroundColor: c.card,
                    color: c.text,
                    paddingHorizontal: space.md,
                    paddingVertical: 12,
                    fontSize: 16,
                    minHeight: input.multiline ? 120 : undefined,
                    textAlignVertical: input.multiline ? 'top' : 'center',
                }}
            />
            {error ? (
                <Text style={{ color: c.cross, fontSize: 13 }}>{error}</Text>
            ) : null}
            {hint && !error ? (
                <Text style={{ color: c.muted, fontSize: 13 }}>{hint}</Text>
            ) : null}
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
    const c = usePalette();

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {options.map((option) => {
                const active = option.value === value;

                return (
                    <Pressable
                        key={option.value}
                        onPress={() => onChange(option.value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        style={{
                            borderWidth: 1,
                            borderColor: active ? c.flame : c.border,
                            backgroundColor: active ? c.flame : c.card,
                            paddingHorizontal: space.md,
                            paddingVertical: space.sm,
                        }}
                    >
                        <Text
                            style={{
                                color: active ? '#fff' : c.text,
                                fontSize: 14,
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

export function Notice({
    children,
    tone = 'info',
}: {
    children: ReactNode;
    tone?: 'info' | 'success' | 'error';
}) {
    const c = usePalette();
    const color =
        tone === 'success' ? c.success : tone === 'error' ? c.cross : c.gold;

    return (
        <View
            style={{
                borderLeftWidth: 3,
                borderLeftColor: color,
                backgroundColor: c.card,
                padding: space.md,
            }}
        >
            <Text style={{ color: c.text, fontSize: 14, lineHeight: 21 }}>
                {children}
            </Text>
        </View>
    );
}

export function Loading() {
    const c = usePalette();

    return (
        <View style={{ padding: space.xxl, alignItems: 'center' }}>
            <ActivityIndicator color={c.flame} />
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
    return (
        <View style={{ paddingVertical: space.xl }}>
            <Body muted>{children}</Body>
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
    const c = usePalette();

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {options.map((option) => {
                const active = value.includes(option.value);

                return (
                    <Pressable
                        key={option.value}
                        disabled={disabled}
                        onPress={() =>
                            onChange(
                                active
                                    ? value.filter(
                                          (item) => item !== option.value,
                                      )
                                    : [...value, option.value],
                            )
                        }
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: active, disabled }}
                        style={{
                            borderWidth: 1,
                            borderColor: active ? c.flame : c.border,
                            backgroundColor: active ? c.flame : c.card,
                            paddingHorizontal: space.md,
                            paddingVertical: space.sm,
                            opacity: disabled ? 0.6 : 1,
                        }}
                    >
                        <Text
                            style={{
                                color: active ? '#fff' : c.text,
                                fontSize: 14,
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
