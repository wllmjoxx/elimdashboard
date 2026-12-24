import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import Ionicons from '@expo/vector-icons/Ionicons';

import {
    Body,
    ErrorState,
    Loading,
    MenuItem,
    MenuList,
    Notice,
    Screen,
    tap,
} from '@/components/ui';
import { errorText, kelola, type Saved } from '@/lib/kelola';
import { space, usePalette } from '@/theme';

type Section = {
    key: string;
    label: string;
    place: string | null;
    isActive: boolean;
    editor: 'section' | 'segment' | null;
};

/** Kelola › Landing page: section order and visibility, plus the editors. */
export default function LandingAdmin() {
    const c = usePalette();
    const queryClient = useQueryClient();
    const list = useQuery({
        queryKey: ['kelola', 'landing'],
        queryFn: () => kelola<{ sections: Section[] }>('/landing'),
    });
    const [message, setMessage] = useState<string | null>(null);
    const [failure, setFailure] = useState<string | null>(null);

    const save = async (path: string, body: object) => {
        setFailure(null);
        try {
            const saved = await kelola<Saved>(path, { method: 'POST', body });
            setMessage(saved.message);
        } catch (e) {
            setFailure(errorText(e));
        } finally {
            await queryClient.invalidateQueries({
                queryKey: ['kelola', 'landing'],
            });
        }
    };

    const move = (index: number, step: -1 | 1) => {
        const sections = list.data?.sections ?? [];
        const target = index + step;
        if (target < 0 || target >= sections.length) return;
        const keys = sections.map((s) => s.key);
        keys.splice(target, 0, ...keys.splice(index, 1));
        tap();
        // Show the new order right away; the server confirms it.
        queryClient.setQueryData(['kelola', 'landing'], {
            sections: keys.map((k) => sections.find((s) => s.key === k)!),
        });
        void save('/landing/bagian/urutan', { keys });
    };

    return (
        <Screen
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
        >
            <Stack.Screen options={{ title: 'Landing page' }} />
            <MenuList>
                <MenuItem
                    icon="play-circle-outline"
                    title="Video & live"
                    detail="Video beranda dan siaran langsung"
                    tone="flame"
                    onPress={() => router.push('/kelola/landing/video')}
                />
                <MenuItem
                    icon="images-outline"
                    title="Segmen & galeri"
                    detail="Tiga segmen bergambar dan galeri beranda"
                    tone="sky"
                    onPress={() => router.push('/kelola/landing/segmen')}
                />
                <MenuItem
                    icon="time-outline"
                    title="Jadwal ibadah"
                    detail="Hari dan jam tiap ibadah"
                    tone="gold"
                    last
                    onPress={() => router.push('/kelola/landing/jadwal')}
                />
            </MenuList>

            {failure ? <Notice tone="error">{failure}</Notice> : null}
            {message ? <Notice tone="success">{message}</Notice> : null}
            {list.isPending ? <Loading /> : null}
            {list.isError ? (
                <ErrorState
                    error={list.error}
                    onRetry={() => void list.refetch()}
                />
            ) : null}
            {list.data ? (
                <MenuList
                    title="Urutan bagian"
                    inset={space.lg + 28 + space.sm}
                    footer="Geser pakai panah, matikan kalau mau disembunyikan."
                >
                    {list.data.sections.map((section, index) => (
                        <Pressable
                            key={section.key}
                            style={({ pressed }) => ({
                                paddingHorizontal: space.lg,
                                paddingVertical: space.sm + 2,
                                backgroundColor: pressed ? c.pressed : c.card,
                            })}
                            disabled={
                                section.editor !== 'section' &&
                                section.editor !== 'segment'
                            }
                            onPress={
                                section.editor === 'section'
                                    ? () =>
                                          router.push(
                                              `/kelola/landing/${section.key}`,
                                          )
                                    : section.editor === 'segment'
                                      ? () =>
                                            router.push(
                                                '/kelola/landing/segmen',
                                            )
                                      : undefined
                            }
                        >
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.sm,
                                }}
                            >
                                <View style={{ gap: 2 }}>
                                    <Arrow
                                        icon="chevron-up"
                                        disabled={index === 0}
                                        onPress={() => move(index, -1)}
                                    />
                                    <Arrow
                                        icon="chevron-down"
                                        disabled={
                                            index ===
                                            list.data.sections.length - 1
                                        }
                                        onPress={() => move(index, 1)}
                                    />
                                </View>
                                <View
                                    style={{
                                        flex: 1,
                                        gap: 1,
                                        opacity: section.isActive ? 1 : 0.5,
                                    }}
                                >
                                    <Body>{section.label}</Body>
                                    {section.place ? (
                                        <Body muted size={14}>
                                            {section.place}
                                        </Body>
                                    ) : null}
                                </View>
                                <Switch
                                    value={section.isActive}
                                    trackColor={{
                                        true: '#34c759',
                                        false: c.fill,
                                    }}
                                    {...{ activeThumbColor: '#ffffff' }}
                                    thumbColor="#fff"
                                    accessibilityLabel={`Tampilkan ${section.label}`}
                                    onValueChange={(value) =>
                                        void save(
                                            `/landing/bagian/${section.key}/tampil`,
                                            { is_active: value },
                                        )
                                    }
                                />
                            </View>
                        </Pressable>
                    ))}
                </MenuList>
            ) : null}
        </Screen>
    );
}

function Arrow({
    icon,
    disabled,
    onPress,
}: {
    icon: 'chevron-up' | 'chevron-down';
    disabled: boolean;
    onPress: () => void;
}) {
    const c = usePalette();

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            hitSlop={6}
            accessibilityLabel={icon === 'chevron-up' ? 'Naikkan' : 'Turunkan'}
            style={{
                width: 28,
                height: 24,
                borderRadius: 8,
                backgroundColor: c.fill,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: disabled ? 0.3 : 1,
            }}
        >
            <Ionicons name={icon} size={16} color={c.text} />
        </Pressable>
    );
}
