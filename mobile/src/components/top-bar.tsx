import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePortal, useServiceHome } from '@/lib/portal';
import { useSession } from '@/lib/session';
import { sf, space, usePalette } from '@/theme';

import { AccessSheet } from './access-sheet';
import { GlassPane, glassShadow } from './glass';
import { InboxSheet, useInbox } from './inbox-sheet';
import { tap } from './tap';
import { FlameMark } from './ui';

const SIZE = 44;

/** Space the floating buttons take beside a page title. */
export const TOP_ACTIONS_WIDTH = SIZE * 3 + space.lg;

/**
 * The same three buttons on every main page, floating at the top right:
 * change access (only with more than one), notifications and the account.
 */
export function TopActions() {
    const insets = useSafeAreaInsets();
    const c = usePalette();
    const { ready, user } = useSession();
    const { portal } = usePortal();
    const home = useServiceHome();
    const [sheet, setSheet] = useState<'access' | 'inbox' | null>(null);
    const inbox = useInbox();
    const portals = home.data?.portals ?? [];
    const unread = inbox.data?.unread ?? 0;

    if (!ready) return null;

    return (
        <>
            <View
                pointerEvents="box-none"
                style={{
                    position: 'absolute',
                    top: insets.top + space.xs,
                    right: space.md,
                    flexDirection: 'row',
                    borderRadius: SIZE / 2,
                    ...glassShadow(c),
                }}
            >
                <GlassPane radius={SIZE / 2} />
                {user ? (
                    <>
                        {portals.length > 1 ? (
                            <BarButton
                                icon="swap-horizontal"
                                label="Ganti akses"
                                onPress={() => setSheet('access')}
                            />
                        ) : null}
                        <BarButton
                            icon="notifications-outline"
                            label={
                                unread > 0
                                    ? `Notifikasi, ${unread} belum dibaca`
                                    : 'Notifikasi'
                            }
                            count={unread}
                            onPress={() => setSheet('inbox')}
                        />
                        <BarButton
                            icon="person-outline"
                            label="Akun"
                            onPress={() => router.push('/pengaturan')}
                        />
                    </>
                ) : (
                    <>
                        <Pressable
                            accessibilityRole="button"
                            onPress={() => {
                                tap();
                                router.push('/masuk');
                            }}
                            style={({ pressed }) => ({
                                height: SIZE,
                                paddingLeft: space.lg + 2,
                                paddingRight: space.sm,
                                justifyContent: 'center',
                                opacity: pressed ? 0.5 : 1,
                            })}
                        >
                            <Text
                                style={{
                                    ...sf.uiBold,
                                    fontSize: 15,
                                    color: c.text,
                                }}
                            >
                                Masuk
                            </Text>
                        </Pressable>
                        <BarButton
                            icon="ellipsis-horizontal"
                            label="Menu lainnya"
                            onPress={() => router.push('/pengaturan')}
                        />
                    </>
                )}
            </View>
            <AccessSheet
                open={sheet === 'access'}
                portals={portals}
                current={portal ?? 'jemaat'}
                onClose={() => setSheet(null)}
            />
            {user ? (
                <InboxSheet
                    open={sheet === 'inbox'}
                    onClose={() => setSheet(null)}
                />
            ) : null}
        </>
    );
}

function BarButton({
    icon,
    label,
    count = 0,
    onPress,
}: {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    count?: number;
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                width: SIZE,
                height: SIZE,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.5 : 1,
            })}
        >
            <Ionicons name={icon} size={21} color={c.text} />
            {count > 0 ? (
                <View
                    style={{
                        position: 'absolute',
                        top: 5,
                        left: SIZE / 2 + 2,
                        minWidth: 16,
                        height: 16,
                        paddingHorizontal: 4,
                        borderRadius: 8,
                        backgroundColor: '#ff3b30',
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Text
                        style={{ ...sf.uiBold, fontSize: 10, color: '#ffffff' }}
                    >
                        {count > 99 ? '99+' : count}
                    </Text>
                </View>
            ) : null}
        </Pressable>
    );
}

/** Large title of a main page, beside the floating buttons. */
export function PageTop({ title }: { title: string }) {
    const c = usePalette();

    return (
        <View
            style={{
                minHeight: SIZE,
                justifyContent: 'center',
                paddingRight: TOP_ACTIONS_WIDTH - space.md,
            }}
        >
            <Text
                accessibilityRole="header"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{
                    ...sf.display,
                    fontSize: 30,
                    lineHeight: 37,
                    letterSpacing: -0.7,
                    color: c.text,
                }}
            >
                {title}
            </Text>
        </View>
    );
}

/** The church's logo and name on Beranda, beside the floating buttons. */
export function BrandTop() {
    const c = usePalette();

    return (
        <View
            style={{
                minHeight: SIZE,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm + 2,
                paddingRight: TOP_ACTIONS_WIDTH - space.md,
            }}
        >
            <FlameMark size={34} />
            <Text
                accessibilityRole="header"
                numberOfLines={1}
                style={{
                    ...sf.display,
                    flex: 1,
                    fontSize: 20,
                    letterSpacing: -0.5,
                    color: c.text,
                }}
            >
                GGP Elim
            </Text>
        </View>
    );
}
