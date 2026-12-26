import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';

import { router } from 'expo-router';
import { useEffect } from 'react';

import { BrandRow, EmberGround } from '@/components/ember';
import { ErrorState, Loading, Screen, tap } from '@/components/ui';
import { getToken } from '@/lib/api';
import { usePortal, useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import type { Portal } from '@/lib/types';
import { ember, sf, radius, space, type } from '@/theme';

const look: Record<
    Portal['key'],
    { icon: keyof typeof Ionicons.glyphMap; tint: [string, string] }
> = {
    jemaat: { icon: 'people', tint: ['#fb923c', '#ea580c'] },
    pelayanan: { icon: 'hand-left', tint: ['#34d399', '#059669'] },
    staf: { icon: 'grid', tint: ['#a78bfa', '#7c3aed'] },
};

/**
 * "Masuk sebagai": after sign-in and at every start, the accesses this account has (Jemaat,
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
            // Signed in but offline: the pages still show what they kept.
            router.replace(getToken() ? '/' : '/masuk');
        } else if (home.data && portals.length <= 1) {
            void choose(portals[0]?.key ?? 'jemaat');
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, user, home.data, portals.length]);

    if (home.isError)
        return (
            <Screen>
                <ErrorState
                    error={home.error}
                    onRetry={() => void home.refetch()}
                />
            </Screen>
        );
    if (home.isPending || portals.length <= 1)
        return (
            <Screen>
                <Loading />
            </Screen>
        );

    return (
        <EmberGround>
            <View
                style={{
                    flex: 1,
                    padding: space.xl,
                    justifyContent: 'space-between',
                }}
            >
                <View style={{ marginTop: space.md }}>
                    <BrandRow />
                </View>

                <View style={{ gap: space.sm }}>
                    <Text style={[type.label, { color: ember.accent }]}>
                        Gereja Gerakan Pentakosta · Ciputat
                    </Text>
                    <Text
                        accessibilityRole="header"
                        style={{
                            ...sf.black,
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
                            ...sf.uiBold,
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
                                        ...sf.display,
                                        fontSize: 22,
                                        letterSpacing: -0.6,
                                        color: ember.text,
                                    }}
                                >
                                    {choice.title}
                                </Text>
                                <Text
                                    style={{
                                        ...sf.body,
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
                            ...sf.body,
                            fontSize: 13,
                            color: ember.muted,
                            textAlign: 'center',
                            marginTop: space.xs,
                        }}
                    >
                        Bisa diganti kapan saja lewat tombol ganti akses di
                        kanan atas.
                    </Text>
                </View>
            </View>
        </EmberGround>
    );
}
