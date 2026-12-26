import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
    Animated,
    BackHandler,
    Easing,
    Keyboard,
    PanResponder,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OnGlass, sf, space, usePalette } from '@/theme';

import { GlassPane, GlassSheen, glassShadow } from './glass';
import { Portal } from './portal';

const RADIUS = 34;

/**
 * Glass sheet that rises from the bottom edge, for a choice, a short form
 * or a list. Closes with the cross, a tap beside it, a swipe down or the
 * phone's back button.
 */
export function Sheet({
    open,
    onClose,
    title,
    detail,
    children,
    footer,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    detail?: string;
    children: ReactNode;
    /** Buttons that stay in place while the content scrolls. */
    footer?: ReactNode;
}) {
    const [shown, setShown] = useState(open);

    useEffect(() => {
        if (open) setShown(true);
    }, [open]);

    if (!shown) return null;

    return (
        <Portal>
            <OnGlass.Provider value>
                <SheetBody
                    open={open}
                    onClose={onClose}
                    onGone={() => setShown(false)}
                    title={title}
                    detail={detail}
                    footer={footer}
                >
                    {children}
                </SheetBody>
            </OnGlass.Provider>
        </Portal>
    );
}

function SheetBody({
    open,
    onClose,
    onGone,
    title,
    detail,
    children,
    footer,
}: {
    open: boolean;
    onClose: () => void;
    onGone: () => void;
    title: string;
    detail?: string;
    children: ReactNode;
    footer?: ReactNode;
}) {
    const c = usePalette();
    const insets = useSafeAreaInsets();
    const { height } = useWindowDimensions();
    const shift = useRef(new Animated.Value(height)).current;
    const [keyboard, setKeyboard] = useState(0);
    const close = useRef(onClose);
    close.current = onClose;
    const gone = useRef(onGone);
    gone.current = onGone;

    useEffect(() => {
        const move = open
            ? Animated.spring(shift, {
                  toValue: 0,
                  damping: 26,
                  stiffness: 260,
                  mass: 0.9,
                  useNativeDriver: true,
              })
            : Animated.timing(shift, {
                  toValue: height,
                  duration: 220,
                  easing: Easing.in(Easing.cubic),
                  useNativeDriver: true,
              });

        move.start(({ finished }) => {
            if (finished && !open) gone.current();
        });

        return () => move.stop();
    }, [open, shift, height]);

    useEffect(() => {
        if (!open) return;

        const back = BackHandler.addEventListener('hardwareBackPress', () => {
            close.current();

            return true;
        });

        return () => back.remove();
    }, [open]);

    useEffect(() => {
        const ios = Platform.OS === 'ios';
        const show = Keyboard.addListener(
            ios ? 'keyboardWillShow' : 'keyboardDidShow',
            (event) => setKeyboard(event.endCoordinates.height),
        );
        const hide = Keyboard.addListener(
            ios ? 'keyboardWillHide' : 'keyboardDidHide',
            () => setKeyboard(0),
        );

        return () => {
            show.remove();
            hide.remove();
        };
    }, []);

    const drag = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, g) =>
                g.dy > 6 && g.dy > Math.abs(g.dx),
            onPanResponderMove: (_, g) => shift.setValue(Math.max(0, g.dy)),
            onPanResponderRelease: (_, g) => {
                if (g.dy > 110 || g.vy > 0.9) {
                    close.current();
                } else {
                    Animated.spring(shift, {
                        toValue: 0,
                        useNativeDriver: true,
                    }).start();
                }
            },
        }),
    ).current;

    const bottom = keyboard > 0 ? keyboard : insets.bottom;

    return (
        <View
            style={[StyleSheet.absoluteFill, { zIndex: 100 }]}
            accessibilityViewIsModal
        >
            <Animated.View
                style={[
                    StyleSheet.absoluteFill,
                    {
                        backgroundColor: c.dark
                            ? 'rgba(0,0,0,0.32)'
                            : 'rgba(20,20,40,0.12)',
                        opacity: shift.interpolate({
                            inputRange: [0, height * 0.6],
                            outputRange: [1, 0],
                            extrapolate: 'clamp',
                        }),
                    },
                ]}
            >
                <Pressable
                    accessibilityLabel="Tutup"
                    style={{ flex: 1 }}
                    onPress={() => {
                        Keyboard.dismiss();
                        onClose();
                    }}
                />
            </Animated.View>
            <Animated.View
                style={{
                    position: 'absolute',
                    left: space.sm,
                    right: space.sm,
                    bottom: bottom + space.sm,
                    maxHeight: height - insets.top - bottom - space.xl,
                    borderRadius: RADIUS,
                    ...glassShadow(c),
                    transform: [{ translateY: shift }],
                }}
            >
                <GlassPane radius={RADIUS} dense />
                <GlassSheen radius={RADIUS} move={shift} range={height * 0.5} />
                <View {...drag.panHandlers}>
                    <View
                        style={{
                            alignSelf: 'center',
                            width: 36,
                            height: 5,
                            borderRadius: 3,
                            marginTop: space.sm,
                            backgroundColor: c.tertiary,
                        }}
                    />
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.md,
                            paddingLeft: space.xl - 4,
                            paddingRight: space.lg,
                            paddingTop: space.md,
                            paddingBottom: space.md,
                        }}
                    >
                        <View style={{ flex: 1, gap: 2 }}>
                            <Text
                                accessibilityRole="header"
                                style={{
                                    ...sf.display,
                                    fontSize: 20,
                                    lineHeight: 25,
                                    letterSpacing: -0.4,
                                    color: c.text,
                                }}
                            >
                                {title}
                            </Text>
                            {detail ? (
                                <Text
                                    style={{
                                        ...sf.body,
                                        fontSize: 14,
                                        lineHeight: 19,
                                        color: c.muted,
                                    }}
                                >
                                    {detail}
                                </Text>
                            ) : null}
                        </View>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Tutup"
                            hitSlop={10}
                            onPress={() => {
                                Keyboard.dismiss();
                                onClose();
                            }}
                            style={({ pressed }) => ({
                                width: 32,
                                height: 32,
                                borderRadius: 16,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: c.fill,
                                opacity: pressed ? 0.6 : 1,
                            })}
                        >
                            <Ionicons name="close" size={19} color={c.text} />
                        </Pressable>
                    </View>
                </View>
                <ScrollView
                    style={{ flexGrow: 0, flexShrink: 1 }}
                    contentContainerStyle={{
                        paddingHorizontal: space.lg,
                        paddingBottom: footer ? space.md : space.xl - 4,
                        gap: space.lg,
                    }}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    {children}
                </ScrollView>
                {footer ? (
                    <View
                        style={{
                            paddingHorizontal: space.lg,
                            paddingTop: space.sm,
                            paddingBottom: space.lg,
                        }}
                    >
                        {footer}
                    </View>
                ) : null}
            </Animated.View>
        </View>
    );
}
