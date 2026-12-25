import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccessCard } from '@/components/access-sheet';
import {
    Backdrop,
    Body,
    ErrorState,
    FlameMark,
    Loading,
    Screen,
} from '@/components/ui';
import { usePortal, useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { sf, space, usePalette } from '@/theme';

/**
 * After sign-in and at every start: the accesses this account has (Jemaat,
 * Pelayanan, Staf), read from the server like the website's /akses.
 */
export default function ChoosePortalScreen() {
    const c = usePalette();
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
        <Backdrop>
            <SafeAreaView style={{ flex: 1 }}>
                <ScrollView
                    contentContainerStyle={{
                        flexGrow: 1,
                        justifyContent: 'center',
                        padding: space.lg + 4,
                        gap: space.xl + 4,
                    }}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={{ alignItems: 'center', gap: space.lg }}>
                        <View
                            style={{
                                width: 76,
                                height: 76,
                                borderRadius: 22,
                                alignItems: 'center',
                                justifyContent: 'center',
                                backgroundColor: c.card,
                            }}
                        >
                            <FlameMark size={50} />
                        </View>
                        <View style={{ alignItems: 'center', gap: 4 }}>
                            <Text
                                accessibilityRole="header"
                                style={{
                                    ...sf.display,
                                    fontSize: 30,
                                    lineHeight: 37,
                                    letterSpacing: -0.7,
                                    textAlign: 'center',
                                    color: c.text,
                                }}
                            >
                                Shalom, {first}
                            </Text>
                            <Body muted>Pilih akses yang ingin dibuka.</Body>
                        </View>
                    </View>
                    <View style={{ gap: space.md }}>
                        {portals.map((choice) => (
                            <AccessCard
                                key={choice.key}
                                portal={choice}
                                active={choice.key === (portal ?? 'jemaat')}
                                onPress={() => void choose(choice.key)}
                            />
                        ))}
                    </View>
                    <Text
                        style={{
                            ...sf.body,
                            fontSize: 13,
                            lineHeight: 18,
                            textAlign: 'center',
                            color: c.muted,
                        }}
                    >
                        Bisa diganti kapan saja lewat tombol panah di kanan
                        atas.
                    </Text>
                </ScrollView>
            </SafeAreaView>
        </Backdrop>
    );
}
