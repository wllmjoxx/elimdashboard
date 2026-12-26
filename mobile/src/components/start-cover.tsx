import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useStartProgress } from '@/lib/start';

import ground from '../../assets/icon-ground.json';

/** As wide as on the phone's own start screen (app.config.ts). */
const LOGO = 150;
const BAR = 132;

/**
 * Takes over from the phone's start screen without a jump: the same logo,
 * and under it a thin bar that shows how far the app really is. Full, the
 * cover melts into the first page.
 */
export function StartCover() {
    const progress = useStartProgress();
    const bar = useRef(new Animated.Value(0)).current;
    const seen = useRef(new Animated.Value(0)).current;
    const cover = useRef(new Animated.Value(1)).current;
    const [gone, setGone] = useState(false);

    useEffect(() => {
        const show = Animated.timing(seen, {
            toValue: 1,
            duration: 260,
            useNativeDriver: true,
        });
        show.start();

        return () => show.stop();
    }, [seen]);

    useEffect(() => {
        const move = Animated.timing(bar, {
            toValue: progress,
            duration: 320,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        });
        const leave = Animated.timing(cover, {
            toValue: 0,
            duration: 380,
            delay: 90,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        });

        if (progress < 1) {
            move.start();

            return () => move.stop();
        }

        // Only a full bar opens the app.
        const open = Animated.sequence([move, leave]);
        open.start(({ finished }) => finished && setGone(true));

        return () => open.stop();
    }, [bar, cover, progress]);

    if (gone) return null;

    const light = ground.color === '#ffffff';

    return (
        <Animated.View
            accessibilityRole="progressbar"
            accessibilityLabel="GGP Elim sedang dibuka"
            accessibilityValue={{
                min: 0,
                max: 100,
                now: Math.round(progress * 100),
            }}
            onLayout={() => void SplashScreen.hideAsync()}
            style={[
                StyleSheet.absoluteFill,
                {
                    zIndex: 500,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: ground.color,
                    opacity: cover,
                },
            ]}
        >
            <StatusBar style={light ? 'dark' : 'light'} />
            <Image
                source={require('../../assets/splash-icon.png')}
                style={{ width: LOGO, height: LOGO }}
                contentFit="contain"
            />
            {/* Beside the layout, so the logo stays in the middle. */}
            <Animated.View
                style={{
                    position: 'absolute',
                    top: '50%',
                    marginTop: LOGO / 2 + 14,
                    width: BAR,
                    height: 3,
                    borderRadius: 2,
                    overflow: 'hidden',
                    opacity: seen,
                    backgroundColor: light
                        ? 'rgba(0,0,0,0.1)'
                        : 'rgba(255,255,255,0.16)',
                }}
            >
                <Animated.View
                    style={{
                        width: BAR,
                        height: 3,
                        transform: [
                            {
                                translateX: bar.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [-BAR, 0],
                                }),
                            },
                        ],
                    }}
                >
                    <View
                        style={{
                            flex: 1,
                            borderRadius: 2,
                            backgroundColor: '#f97316',
                        }}
                    />
                </Animated.View>
            </Animated.View>
        </Animated.View>
    );
}
