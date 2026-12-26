import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
    type AlertButton,
    Animated,
    BackHandler,
    Easing,
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';

import { type Question, questions } from '@/lib/alert';
import { OnGlass, sf, space, usePalette } from '@/theme';

import { GlassPane, GlassSheen, glassShadow } from './glass';
import { tap } from './tap';

const RADIUS = 30;

/** Questions of the app ("Hapus?"), one at a time, over everything else. */
export function Dialogs() {
    const question = useSyncExternalStore(
        questions.subscribe,
        questions.first,
        questions.first,
    );

    return question ? (
        <OnGlass.Provider value>
            <Dialog key={question.id} question={question} />
        </OnGlass.Provider>
    ) : null;
}

function Dialog({ question }: { question: Question }) {
    const c = usePalette();
    const away = useRef(new Animated.Value(1)).current;
    const [leaving, setLeaving] = useState(false);
    const cancel = question.buttons.find((button) => button.style === 'cancel');

    useEffect(() => {
        Keyboard.dismiss();
        Animated.spring(away, {
            toValue: 0,
            damping: 24,
            stiffness: 320,
            mass: 0.8,
            useNativeDriver: true,
        }).start();
    }, [away]);

    const answer = (button?: AlertButton) => {
        if (leaving) return;

        setLeaving(true);
        Animated.timing(away, {
            toValue: 1,
            duration: 150,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
        }).start(() => {
            questions.done(question.id);
            void button?.onPress?.();
        });
    };
    const latest = useRef(answer);
    latest.current = answer;

    useEffect(() => {
        const back = BackHandler.addEventListener('hardwareBackPress', () => {
            latest.current(cancel);

            return true;
        });

        return () => back.remove();
    }, [cancel]);

    const seen = away.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 0],
        extrapolate: 'clamp',
    });

    return (
        <View
            accessibilityViewIsModal
            style={[
                StyleSheet.absoluteFill,
                {
                    zIndex: 200,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: space.xl,
                },
            ]}
        >
            <Animated.View
                style={[
                    StyleSheet.absoluteFill,
                    {
                        opacity: seen,
                        backgroundColor: c.dark
                            ? 'rgba(0,0,0,0.42)'
                            : 'rgba(20,20,40,0.2)',
                    },
                ]}
            >
                <Pressable
                    accessibilityLabel="Tutup"
                    style={{ flex: 1 }}
                    onPress={() => answer(cancel)}
                />
            </Animated.View>
            <Animated.View
                accessibilityRole="alert"
                style={{
                    width: '100%',
                    maxWidth: 340,
                    borderRadius: RADIUS,
                    padding: space.xl,
                    gap: space.lg,
                    opacity: seen,
                    ...glassShadow(c),
                    transform: [
                        {
                            scale: away.interpolate({
                                inputRange: [0, 1],
                                outputRange: [1, 0.92],
                            }),
                        },
                    ],
                }}
            >
                <GlassPane radius={RADIUS} dense />
                <GlassSheen radius={RADIUS} move={away} range={1} />
                <View style={{ gap: 6 }}>
                    <Text
                        style={{
                            ...sf.display,
                            fontSize: 19,
                            lineHeight: 25,
                            letterSpacing: -0.3,
                            color: c.text,
                        }}
                    >
                        {question.title}
                    </Text>
                    {question.message ? (
                        <Text
                            style={{
                                ...sf.body,
                                fontSize: 15,
                                lineHeight: 21,
                                color: c.muted,
                            }}
                        >
                            {question.message}
                        </Text>
                    ) : null}
                </View>
                <View style={{ flexDirection: 'row', gap: space.md }}>
                    {question.buttons.map((button) => {
                        const quiet = button.style === 'cancel';

                        return (
                            <Pressable
                                key={button.text}
                                accessibilityRole="button"
                                onPress={() => {
                                    tap();
                                    answer(button);
                                }}
                                style={({ pressed }) => ({
                                    flex: 1,
                                    minHeight: 48,
                                    paddingHorizontal: space.md,
                                    borderRadius: 24,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity: pressed ? 0.65 : 1,
                                    backgroundColor: quiet
                                        ? c.fill
                                        : button.style === 'destructive'
                                          ? c.cross
                                          : c.flame,
                                })}
                            >
                                <Text
                                    style={{
                                        ...sf.uiBold,
                                        fontSize: 16,
                                        color: quiet
                                            ? c.text
                                            : button.style === 'destructive'
                                              ? c.dark
                                                  ? '#2a0606'
                                                  : '#ffffff'
                                              : c.onFlame,
                                    }}
                                >
                                    {button.text}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            </Animated.View>
        </View>
    );
}
