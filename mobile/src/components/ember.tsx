import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ember, sf, space, type } from '@/theme';

import { Body, Button, FlameMark, Heading, Panel } from './ui';

/** Dark ground with the church's warm lights, behind sign-in and "Masuk sebagai". */
export function EmberGround({ children }: { children: ReactNode }) {
    return (
        <View style={{ flex: 1, backgroundColor: ember.base }}>
            <Light color={ember.glowA} size={460} left={-200} bottom={-160} />
            <Light color={ember.glowB} size={380} right={-170} top={-140} />
            <Light color={ember.glowC} size={260} right={-80} bottom={120} />
            <SafeAreaView style={{ flex: 1 }}>{children}</SafeAreaView>
        </View>
    );
}

/** Logo in a ring with the church's name beside it. */
export function BrandRow() {
    return (
        <View
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm + 2,
            }}
        >
            <View
                style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    borderWidth: 1,
                    borderColor: 'rgba(255,255,255,0.22)',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <FlameMark size={30} onDark />
            </View>
            <View>
                <Text style={{ ...sf.black, fontSize: 18, color: ember.text }}>
                    GGP ELIM
                </Text>
                <Text style={[type.label, { fontSize: 9, color: ember.muted }]}>
                    Rumah Kasih Karunia
                </Text>
            </View>
        </View>
    );
}

/**
 * Sign-in and registration, laid out like the website's: brand and way back
 * on top, everything to fill in on one card.
 */
export function SignInCard({
    title,
    detail,
    children,
}: {
    title: string;
    detail?: string;
    children: ReactNode;
}) {
    return (
        <EmberGround>
            <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
                <ScrollView
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        flexGrow: 1,
                        justifyContent: 'center',
                        padding: space.lg,
                        gap: space.lg,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                        }}
                    >
                        <BrandRow />
                        <Text
                            accessibilityRole="button"
                            onPress={() =>
                                router.canGoBack()
                                    ? router.back()
                                    : router.replace('/')
                            }
                            style={{
                                ...sf.uiBold,
                                fontSize: 15,
                                paddingVertical: space.md,
                                paddingLeft: space.md,
                                color: ember.text,
                            }}
                        >
                            Tutup
                        </Text>
                    </View>
                    <Panel style={{ gap: space.lg, padding: space.xl }}>
                        <View style={{ gap: 4 }}>
                            <Heading size={26}>{title}</Heading>
                            {detail ? (
                                <Body muted size={15}>
                                    {detail}
                                </Body>
                            ) : null}
                        </View>
                        {children}
                    </Panel>
                </ScrollView>
            </KeyboardAvoidingView>
        </EmberGround>
    );
}

/** Two quiet choices next to each other under the main button. */
export function SideBySide({
    items,
}: {
    items: { title: string; onPress: () => void; disabled?: boolean }[];
}) {
    return (
        <View style={{ flexDirection: 'row', gap: space.md }}>
            {items.map((item) => (
                <View key={item.title} style={{ flex: 1 }}>
                    <Button size="sm" variant="outline" {...item} />
                </View>
            ))}
        </View>
    );
}

/** Soft round light on the ground. */
function Light({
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

// Many faint rings read as one soft light (no blur needed).
const RINGS = Array.from({ length: 14 }, (_, i) => 1 - i * 0.065);
