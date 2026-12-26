import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet } from 'react-native';

import { usePortal } from '@/lib/portal';

import ground from '../../assets/icon-ground.json';

/** As wide as on the phone's own start screen (app.config.ts). */
const LOGO = 150;
const BREATH = 1500;

/**
 * Takes over from the phone's start screen without a jump: the logo softly
 * fades out and in until the first page is there, at least once, then the
 * whole cover melts into that page.
 */
export function StartCover() {
    const { placed } = usePortal();
    const light = useRef(new Animated.Value(1)).current;
    const cover = useRef(new Animated.Value(1)).current;
    const [breathed, setBreathed] = useState(false);
    const [gone, setGone] = useState(false);

    useEffect(() => {
        let loop: Animated.CompositeAnimation | null = null;
        let open = true;
        const fade = (toValue: number) =>
            Animated.timing(light, {
                toValue,
                duration: BREATH / 2,
                easing: Easing.inOut(Easing.sin),
                useNativeDriver: true,
            });

        void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
            if (!open) return;

            if (calm) {
                setBreathed(true);

                return;
            }

            loop = Animated.loop(Animated.sequence([fade(0.3), fade(1)]));
            loop.start();
        });
        const timer = setTimeout(() => setBreathed(true), BREATH);

        return () => {
            open = false;
            loop?.stop();
            clearTimeout(timer);
        };
    }, [light]);

    useEffect(() => {
        if (!placed || !breathed) return;

        const leave = Animated.timing(cover, {
            toValue: 0,
            duration: 380,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        });
        leave.start(({ finished }) => finished && setGone(true));

        return () => leave.stop();
    }, [placed, breathed, cover]);

    if (gone) return null;

    return (
        <Animated.View
            accessibilityLabel="GGP Elim sedang dibuka"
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
            <StatusBar style={ground.color === '#ffffff' ? 'dark' : 'light'} />
            <Animated.View style={{ opacity: light }}>
                <Image
                    source={require('../../assets/splash-icon.png')}
                    style={{ width: LOGO, height: LOGO }}
                    contentFit="contain"
                />
            </Animated.View>
        </Animated.View>
    );
}
