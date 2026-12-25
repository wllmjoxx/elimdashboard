import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { sf, space, usePalette } from '@/theme';

import { Panel, Pill } from './ui';

/** "Jumat, 1 Januari 2027" → day name, number, month. */
function parts(label: string) {
    const match = /^(\S+),\s+(\d+)\s+(\S+)/.exec(label);

    return match
        ? { day: match[1]!, date: match[2]!, month: match[3]!.slice(0, 3) }
        : null;
}

/**
 * One duty: the date as a calendar leaf on the left, so it is seen first,
 * then what the person does and where.
 */
export function DutyCard({
    dateLabel,
    title,
    detail,
    status,
    statusTone = 'muted',
    onPress,
    children,
}: {
    dateLabel: string;
    title: string;
    detail: string;
    status?: string;
    statusTone?: 'success' | 'danger' | 'muted' | 'flame';
    onPress?: () => void;
    children?: ReactNode;
}) {
    const c = usePalette();
    const date = parts(dateLabel);

    return (
        <Panel onPress={onPress} style={{ gap: space.lg }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md + 2,
                }}
            >
                {date ? (
                    <View
                        accessible
                        accessibilityLabel={dateLabel}
                        style={{
                            width: 58,
                            borderRadius: 14,
                            paddingVertical: 7,
                            alignItems: 'center',
                            backgroundColor: c.fill,
                        }}
                    >
                        <Text
                            style={{ ...sf.ui, fontSize: 12, color: c.muted }}
                        >
                            {date.day}
                        </Text>
                        <Text
                            style={{
                                ...sf.display,
                                fontSize: 24,
                                lineHeight: 28,
                                letterSpacing: -0.6,
                                color: c.text,
                            }}
                        >
                            {date.date}
                        </Text>
                        <Text
                            style={{ ...sf.ui, fontSize: 12, color: c.muted }}
                        >
                            {date.month}
                        </Text>
                    </View>
                ) : null}
                <View style={{ flex: 1, gap: 3 }}>
                    <Text
                        style={{
                            ...sf.display,
                            fontSize: 20,
                            lineHeight: 25,
                            letterSpacing: -0.4,
                            color: c.text,
                        }}
                    >
                        {title}
                    </Text>
                    <Text
                        style={{
                            ...sf.body,
                            fontSize: 15,
                            lineHeight: 20,
                            color: c.muted,
                        }}
                    >
                        {detail}
                    </Text>
                    {status ? (
                        <View style={{ marginTop: 3 }}>
                            <Pill tone={statusTone}>{status}</Pill>
                        </View>
                    ) : null}
                </View>
            </View>
            {children}
        </Panel>
    );
}

/** Times next to each other; the one that matters is bold. */
export function TimeCells({
    cells,
}: {
    cells: { label: string; value: string; strong?: boolean }[];
}) {
    const c = usePalette();

    return (
        <View
            style={{
                flexDirection: 'row',
                paddingVertical: space.md,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderColor: c.border,
            }}
        >
            {cells.map((cell) => (
                <View key={cell.label} style={{ flex: 1, gap: 2 }}>
                    <Text style={{ ...sf.body, fontSize: 13, color: c.muted }}>
                        {cell.label}
                    </Text>
                    <Text
                        style={{
                            ...(cell.strong ? sf.display : sf.ui),
                            fontSize: 18,
                            letterSpacing: -0.3,
                            fontVariant: ['tabular-nums'],
                            color: c.text,
                        }}
                    >
                        {cell.value}
                    </Text>
                </View>
            ))}
        </View>
    );
}
