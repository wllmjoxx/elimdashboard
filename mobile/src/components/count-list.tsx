import { Text, View } from 'react-native';

import type { PersonCount } from '@/lib/roster';
import { sf, space, usePalette } from '@/theme';

import { MenuList } from './ui';

const KINDS = [
    { key: 'raya', label: 'Ibadah Raya' },
    { key: 'komisi', label: 'Komisi' },
] as const;

/** Duties this month: Ibadah Raya and komisi apart, each with its weeks. */
export function CountList({
    people,
    weeks,
}: {
    people: PersonCount[];
    weeks: { key: string; label: string }[];
}) {
    const c = usePalette();

    return (
        <MenuList
            inset={space.lg}
            footer="Kotak kecil: tugas tiap minggu, oranye berarti dua kali atau lebih."
        >
            {people.map((person) => (
                <View
                    key={person.userId}
                    style={{ padding: space.lg, gap: space.sm }}
                >
                    <Text style={{ ...sf.uiBold, fontSize: 16, color: c.text }}>
                        {person.name}
                    </Text>
                    {KINDS.map(({ key, label }) => (
                        <View
                            key={key}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: space.sm,
                            }}
                        >
                            <Text
                                style={{
                                    flex: 1,
                                    ...sf.body,
                                    fontSize: 14,
                                    color: c.muted,
                                }}
                            >
                                {label}
                            </Text>
                            {weeks.map((week) => {
                                const times = person[key].weeks[week.key] ?? 0;

                                return (
                                    <View
                                        key={week.key}
                                        accessibilityLabel={`${week.label}: ${times} kali`}
                                        style={{
                                            width: 24,
                                            height: 24,
                                            borderRadius: 7,
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor:
                                                times >= 2 ? c.flame : c.fill,
                                        }}
                                    >
                                        <Text
                                            style={{
                                                ...sf.ui,
                                                fontSize: 12,
                                                color:
                                                    times >= 2
                                                        ? c.onFlame
                                                        : times
                                                          ? c.text
                                                          : c.tertiary,
                                            }}
                                        >
                                            {times}
                                        </Text>
                                    </View>
                                );
                            })}
                            <Text
                                style={{
                                    width: 28,
                                    textAlign: 'right',
                                    ...sf.uiBold,
                                    fontSize: 17,
                                    color: person[key].total
                                        ? c.text
                                        : c.tertiary,
                                }}
                            >
                                {person[key].total}
                            </Text>
                        </View>
                    ))}
                </View>
            ))}
        </MenuList>
    );
}
