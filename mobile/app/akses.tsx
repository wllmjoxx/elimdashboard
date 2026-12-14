import { router } from 'expo-router';
import { useEffect } from 'react';

import {
    Body,
    ErrorState,
    Heading,
    Label,
    Loading,
    Panel,
    Screen,
} from '@/components/ui';
import { usePortal, useServiceHome } from '@/lib/portal';
import { usePalette } from '@/theme';

/**
 * "Masuk sebagai": shown after sign-in to people with more than one access.
 */
export default function ChoosePortalScreen() {
    const c = usePalette();
    const home = useServiceHome();
    const { portal, choose } = usePortal();
    const portals = home.data?.portals ?? [];

    useEffect(() => {
        if (home.data && portals.length <= 1) {
            router.replace('/');
        }
    }, [home.data, portals.length]);

    if (home.isPending) return <Loading />;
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
        <Screen>
            <Label>Masuk sebagai</Label>
            <Heading>Pilih akses</Heading>
            <Body muted>
                Anda punya lebih dari satu akses. Bisa diganti kapan saja dari
                menu Akun.
            </Body>
            {portals.map((item) => (
                <Panel
                    key={item.key}
                    onPress={() => void choose(item.key)}
                    style={
                        portal === item.key
                            ? { borderColor: c.flame }
                            : undefined
                    }
                >
                    <Heading size={20}>{item.title}</Heading>
                    <Body muted>{item.description}</Body>
                </Panel>
            ))}
        </Screen>
    );
}
