import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { router } from 'expo-router';
import { useEffect } from 'react';

import { ErrorState, FlameMark, Loading, Screen, tap } from '@/components/ui';
import { usePortal, useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import type { Portal } from '@/lib/types';
import { ember, fonts, radius, space, type } from '@/theme';

const look: Record<
    Portal['key'],
    { icon: keyof typeof Ionicons.glyphMap; tint: [string, string] }
> = {
    jemaat: { icon: 'people', tint: ['#fb923c', '#ea580c'] },
    pelayanan: { icon: 'hand-left', tint: ['#34d399', '#059669'] },
    staf: { icon: 'grid', tint: ['#a78bfa', '#7c3aed'] },
};

/**
 * "Masuk sebagai": after sign-in, the accesses this account has (Jemaat,
 * Pelayanan, Staf), read from the server like the website's /akses.
 */
export default function ChoosePortalScreen() {
    const { ready, user } = useSession();
    const home = useServiceHome();
    const { portal, choose } = usePortal();
    const portals = home.data?.portals ?? [];
    const first = user?.name.split(' ')[0] ?? '';

    // One access only: nothing to choose.
    useEffect(() => {
        if (!ready) {
            return;
        }

        if (!user) {
            router.replace('/masuk');
        } else if (home.data && portals.length <= 1) {
            void choose(portals[0]?.key ?? 'jemaat');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, user, home.data, portals.length]);

    if (home.isPending || portals.length <= 1) return <Loading />;
    if (home.isError)
        return (
            <Screen>
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            </Screen>
        );

    return (
        <View style={{ flex: 1, backgroundColor: ember.base }}>
            <Light color={ember.glowA} size={460} left={-200} bottom={-160} />
            <Light color={ember.glowB} size={380} right={-170} top={-140} />
            <Light color={ember.glowC} size={260} right={-80} bottom={120} />
            <SafeAreaView style={{ flex: 1 }}>
                <View
                    style={{
                        flex: 1,
                        padding: space.xl,
                        justifyContent: 'space-between',
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.sm + 2,
                            marginTop: space.md,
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
                            <FlameMark size={24} />
                        </View>
                        <View>
                            <Text
                                style={{
                                    fontFamily: fonts.black,
                                    fontSize: 18,
                                    color: ember.text,
                                }}
                            >
                                GGP ELIM
                            </Text>
                            <Text
                                style={[
                                    type.label,
                                    { fontSize: 9, color: ember.muted },
                                ]}
                            >
                                Rumah Kasih Karunia
                            </Text>
                        </View>
                    </View>

                    <View style={{ gap: space.sm }}>
                        <Text style={[type.label, { color: ember.accent }]}>
                            Gereja Gerakan Pentakosta · Ciputat
                        </Text>
                        <Text
                            accessibilityRole="header"
                            style={{
                                fontFamily: fonts.black,
                                fontSize: 58,
                                lineHeight: 54,
                                letterSpacing: -2.4,
                                color: ember.text,
                            }}
                        >
                            {`Shalom,\n${first}!`}
                        </Text>
                        <Text
                            style={{
                                fontFamily: fonts.uiBold,
                                fontSize: 16,
                                color: ember.text,
                            }}
                        >
                            Akun Anda punya lebih dari satu akses.
                        </Text>
                    </View>

                    <View style={{ gap: space.md }}>
                        <Text style={[type.label, { color: ember.muted }]}>
                            Masuk sebagai
                        </Text>
                        {portals.map((choice) => (
                            <Pressable
                                key={choice.key}
                                accessibilityRole="button"
                                accessibilityLabel={`Masuk sebagai ${choice.title}`}
                                onPress={() => {
                                    tap();
                                    void choose(choice.key);
                                }}
                                style={({ pressed }) => ({
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.lg,
                                    padding: space.lg,
                                    borderRadius: radius.card,
                                    backgroundColor: 'rgba(255,255,255,0.07)',
                                    borderWidth: 1,
                                    borderColor:
                                        portal === choice.key
                                            ? ember.accent
                                            : 'rgba(255,255,255,0.14)',
                                    transform: [{ scale: pressed ? 0.98 : 1 }],
                                })}
                            >
                                <LinearGradient
                                    colors={look[choice.key].tint}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 28,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Ionicons
                                        name={look[choice.key].icon}
                                        size={26}
                                        color="#ffffff"
                                    />
                                </LinearGradient>
                                <View style={{ flex: 1, gap: 2 }}>
                                    <Text
                                        style={{
                                            fontFamily: fonts.display,
                                            fontSize: 22,
                                            letterSpacing: -0.6,
                                            color: ember.text,
                                        }}
                                    >
                                        {choice.title}
                                    </Text>
                                    <Text
                                        style={{
                                            fontFamily: fonts.body,
                                            fontSize: 14,
                                            lineHeight: 19,
                                            color: ember.muted,
                                        }}
                                    >
                                        {choice.description}
                                    </Text>
                                </View>
                                <Ionicons
                                    name="arrow-forward"
                                    size={22}
                                    color={ember.text}
                                />
                            </Pressable>
                        ))}
                        <Text
                            style={{
                                fontFamily: fonts.body,
                                fontSize: 13,
                                color: ember.muted,
                                textAlign: 'center',
                                marginTop: space.xs,
                            }}
                        >
                            Bisa diganti kapan saja di Pengaturan › Ganti akses.
                        </Text>
                    </View>
                </View>
            </SafeAreaView>
        </View>
    );
}

/** Soft round light on the band. */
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
