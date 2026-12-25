import { requireNativeModule, requireNativeView } from 'expo';
import { Platform, type ViewProps } from 'react-native';
import type { ComponentType } from 'react';

/** 0: nearly opaque panel, 1: blur, 2: blur with light bending at the rim. */
export type GlassLevel = 0 | 1 | 2;

type GlassModule = {
    getLevel(): GlassLevel;
    addListener(
        event: 'onLevelChange',
        listener: (change: { level: GlassLevel }) => void,
    ): { remove(): void };
};

type GlassProps = ViewProps & {
    glassRadius: number;
    blurAmount: number;
    glassTint: number;
    solidTint: number;
    dark: boolean;
};

const android = Platform.OS === 'android';

/** Only on Android; iPhone has its own material and the web its own blur. */
export const glassModule = android
    ? requireNativeModule<GlassModule>('LiquidGlass')
    : null;

export const NativeGlassBackdrop: ComponentType<ViewProps> | null = android
    ? requireNativeView<ViewProps>('LiquidGlass', 'GlassBackdropView')
    : null;

export const NativeLiquidGlass: ComponentType<GlassProps> | null = android
    ? requireNativeView<GlassProps>('LiquidGlass', 'LiquidGlassView')
    : null;
