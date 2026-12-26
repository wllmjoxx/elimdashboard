import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { Platform, type ViewProps } from 'react-native';
import type { ComponentType } from 'react';

/** 0: nearly opaque panel, 1: blur, 2: blur with light bending at the rim. */
export type GlassLevel = 0 | 1 | 2;

type GlassModule = {
    getLevel(): GlassLevel;
    /** The soft drop of a message; quiet when the phone is on silent. */
    playDrop(): void;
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

/**
 * Only on Android; iPhone has its own material and the web its own blur.
 * Null too when a build came out without the module: plain panels then,
 * never an app that closes at the start.
 */
export const glassModule =
    Platform.OS === 'android'
        ? requireOptionalNativeModule<GlassModule>('LiquidGlass')
        : null;

export const NativeGlassBackdrop: ComponentType<ViewProps> | null = glassModule
    ? requireNativeView<ViewProps>('LiquidGlass', 'GlassBackdropView')
    : null;

export const NativeLiquidGlass: ComponentType<GlassProps> | null = glassModule
    ? requireNativeView<GlassProps>('LiquidGlass', 'LiquidGlassView')
    : null;
