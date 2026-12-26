import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { sf, space, usePalette } from '@/theme';

import { tap } from './tap';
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
    folds,
    children,
}: {
    dateLabel: string;
    title: string;
    detail: string;
    status?: string;
    statusTone?: 'success' | 'danger' | 'muted' | 'flame';
    onPress?: () => void;
    /** Starts closed; the arrow (or the whole top) shows what is inside. */
    folds?: boolean;
    children?: ReactNode;
}) {
    const c = usePalette();
    const [open, setOpen] = useState(false);
    const foldable = folds && !!children;
    const date = parts(dateLabel);

    return (
        <Panel onPress={onPress} style={{ gap: space.lg }}>
            <Pressable
                disabled={!foldable}
                accessibilityRole={foldable ? 'button' : undefined}
                accessibilityState={foldable ? { expanded: open } : undefined}
                onPress={() => {
                    tap();
                    setOpen(!open);
                }}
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
                {foldable ? (
                    <View
                        style={{
                            width: 36,
                            height: 36,
                            borderRadius: 18,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: c.fill,
                        }}
                    >
                        <Ionicons
                            name={open ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={c.text}
                        />
                    </View>
                ) : null}
            </Pressable>
            {foldable && !open ? null : children}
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

/**
 * Who serves where: a grey card inside the white one, one line per post,
 * the names on the right.
 */
export function PostList({
    posts,
    onPress,
}: {
    posts: {
        key: string | number;
        position: string;
        names: string[];
        /** People still missing. */
        missing?: number;
        /** What is wrong with these names. */
        notes?: string[];
    }[];
    onPress?: (key: string | number) => void;
}) {
    const c = usePalette();

    return (
        <View
            style={{
                borderRadius: 16,
                backgroundColor: c.fill,
                overflow: 'hidden',
            }}
        >
            {posts.map((post, index) => (
                <Pressable
                    key={post.key}
                    disabled={!onPress}
                    accessibilityRole={onPress ? 'button' : undefined}
                    onPress={() => {
                        tap();
                        onPress?.(post.key);
                    }}
                    style={({ pressed }) => ({
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space.md,
                        minHeight: 46,
                        marginLeft: space.lg,
                        paddingRight: onPress ? space.md : space.lg,
                        paddingVertical: 11,
                        borderTopWidth: index ? StyleSheet.hairlineWidth : 0,
                        borderTopColor: c.border,
                        opacity: pressed ? 0.6 : 1,
                    })}
                >
                    <Text
                        style={{
                            // The post keeps its line while the names are short.
                            flexGrow: 1,
                            flexShrink: 1,
                            ...sf.body,
                            fontSize: 15,
                            lineHeight: 20,
                            color: c.muted,
                        }}
                    >
                        {post.position}
                    </Text>
                    <View
                        style={{
                            maxWidth: '55%',
                            alignItems: 'flex-end',
                            gap: 2,
                        }}
                    >
                        {post.names.map((name, i) => (
                            <Text
                                key={`${i}-${name}`}
                                style={{
                                    ...sf.uiBold,
                                    fontSize: 15,
                                    lineHeight: 20,
                                    textAlign: 'right',
                                    color: c.text,
                                }}
                            >
                                {name}
                            </Text>
                        ))}
                        {post.missing ? (
                            <Text
                                style={{
                                    ...sf.ui,
                                    fontSize: 14,
                                    lineHeight: 20,
                                    color: c.cross,
                                }}
                            >
                                {post.names.length === 0
                                    ? 'Belum diassign'
                                    : `${post.missing} belum diassign`}
                            </Text>
                        ) : null}
                        {post.notes?.map((note) => (
                            <Text
                                key={note}
                                style={{
                                    ...sf.body,
                                    fontSize: 13,
                                    lineHeight: 17,
                                    textAlign: 'right',
                                    color: c.cross,
                                }}
                            >
                                {note}
                            </Text>
                        ))}
                    </View>
                    {onPress ? (
                        <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={c.tertiary}
                        />
                    ) : null}
                </Pressable>
            ))}
        </View>
    );
}
