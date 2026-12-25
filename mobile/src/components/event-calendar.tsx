import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ChurchEvent } from '@/lib/types';
import { sf, space, usePalette } from '@/theme';

import { dayKey, longDate } from './date-picker';
import { tap } from './tap';
import { Empty, MonthBar } from './ui';

export type CalendarView = 'month' | 'week' | 'day';

/** What a calendar needs of an event. */
export type CalendarEvent = Pick<
    ChurchEvent,
    'id' | 'title' | 'startsAt' | 'endsAt' | 'state' | 'placeLabel' | 'platform'
>;

const NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const add = (date: Date, days: number) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const monday = (date: Date) => add(date, -((date.getDay() + 6) % 7));
const clock = (value: string) => value.slice(11, 16).replace(':', '.');

/** First and last day a view shows, for loading them. */
export function rangeOf(view: CalendarView, date: Date): [string, string] {
    if (view === 'day') return [dayKey(date), dayKey(date)];

    if (view === 'week') {
        return [dayKey(monday(date)), dayKey(add(monday(date), 6))];
    }

    const first = monday(new Date(date.getFullYear(), date.getMonth(), 1));

    return [dayKey(first), dayKey(add(first, 41))];
}

function on<T extends CalendarEvent>(events: T[], key: string): T[] {
    return events
        .filter(
            (event) =>
                event.startsAt.slice(0, 10) <= key &&
                (event.endsAt ?? event.startsAt).slice(0, 10) >= key,
        )
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

function times(event: CalendarEvent, key: string): [string, string | null] {
    const starts = event.startsAt.slice(0, 10) === key;
    const ends = event.endsAt?.slice(0, 10) === key;

    if (starts) {
        return [clock(event.startsAt), ends ? clock(event.endsAt!) : null];
    }

    return ends ? ['s.d.', clock(event.endsAt!)] : ['Sehari', 'penuh'];
}

/** Events of a month (with the picked day under it), a week or a day. */
export function EventCalendar<T extends CalendarEvent>({
    view,
    date,
    onDate,
    events,
    onOpen,
}: {
    view: CalendarView;
    date: Date;
    onDate: (date: Date) => void;
    events: T[];
    onOpen: (event: T) => void;
}) {
    const start = monday(date);
    const move = (step: 1 | -1) =>
        onDate(
            view === 'month'
                ? new Date(date.getFullYear(), date.getMonth() + step, 1)
                : add(date, step * (view === 'week' ? 7 : 1)),
        );
    const label =
        view === 'month'
            ? date.toLocaleDateString('id-ID', {
                  month: 'long',
                  year: 'numeric',
              })
            : view === 'week'
              ? `${start.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${add(start, 6).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`
              : date.toLocaleDateString('id-ID', {
                    weekday: 'short',
                    day: 'numeric',
                    month: 'long',
                });
    const picked = dayKey(date);

    return (
        <View style={{ gap: space.lg }}>
            <MonthBar
                label={label}
                onPrevious={() => move(-1)}
                onNext={() => move(1)}
            />
            {view === 'month' ? (
                <MonthGrid date={date} events={events} onDate={onDate} />
            ) : null}
            {view === 'week' ? (
                Array.from({ length: 7 }, (_, index) => {
                    const key = dayKey(add(start, index));

                    return (
                        <DayList
                            key={key}
                            dayKey={key}
                            events={on(events, key)}
                            onOpen={onOpen}
                            compact
                        />
                    );
                })
            ) : (
                <DayList
                    dayKey={picked}
                    events={on(events, picked)}
                    onOpen={onOpen}
                />
            )}
        </View>
    );
}

function MonthGrid<T extends CalendarEvent>({
    date,
    events,
    onDate,
}: {
    date: Date;
    events: T[];
    onDate: (date: Date) => void;
}) {
    const c = usePalette();
    const first = monday(new Date(date.getFullYear(), date.getMonth(), 1));
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    const blanks =
        (new Date(date.getFullYear(), date.getMonth(), 1).getDay() + 6) % 7;
    const weeks = Math.ceil((blanks + last.getDate()) / 7);
    const today = dayKey(new Date());
    const picked = dayKey(date);

    return (
        <View
            style={{
                padding: space.md,
                borderRadius: 22,
                backgroundColor: c.card,
            }}
        >
            <View style={{ flexDirection: 'row', marginBottom: 4 }}>
                {NAMES.map((name) => (
                    <Text
                        key={name}
                        style={{
                            flex: 1,
                            ...sf.ui,
                            fontSize: 12,
                            textAlign: 'center',
                            color: c.muted,
                        }}
                    >
                        {name}
                    </Text>
                ))}
            </View>
            {Array.from({ length: weeks }, (_, week) => (
                <View key={week} style={{ flexDirection: 'row' }}>
                    {NAMES.map((name, column) => {
                        const day = add(first, week * 7 + column);
                        const key = dayKey(day);
                        const count = on(events, key).length;
                        const active = key === picked;

                        return (
                            <Pressable
                                key={name}
                                accessibilityRole="button"
                                accessibilityLabel={`${longDate(key)}, ${count} kegiatan`}
                                accessibilityState={{ selected: active }}
                                onPress={() => {
                                    tap();
                                    onDate(day);
                                }}
                                style={{
                                    flex: 1,
                                    height: 50,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    opacity:
                                        day.getMonth() === date.getMonth()
                                            ? 1
                                            : 0.32,
                                }}
                            >
                                <View
                                    style={{
                                        width: 36,
                                        height: 36,
                                        borderRadius: 18,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        backgroundColor: active
                                            ? c.flame
                                            : 'transparent',
                                    }}
                                >
                                    <Text
                                        style={{
                                            ...(active || key === today
                                                ? sf.uiBold
                                                : sf.body),
                                            fontSize: 16,
                                            color: active
                                                ? c.onFlame
                                                : key === today
                                                  ? c.flame
                                                  : c.text,
                                        }}
                                    >
                                        {day.getDate()}
                                    </Text>
                                </View>
                                <View
                                    style={{
                                        height: 5,
                                        marginTop: 2,
                                        flexDirection: 'row',
                                        gap: 3,
                                    }}
                                >
                                    {Array.from(
                                        { length: Math.min(count, 3) },
                                        (_, i) => (
                                            <View
                                                key={i}
                                                style={{
                                                    width: 5,
                                                    height: 5,
                                                    borderRadius: 3,
                                                    backgroundColor: c.flame,
                                                }}
                                            />
                                        ),
                                    )}
                                </View>
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

function DayList<T extends CalendarEvent>({
    dayKey: key,
    events,
    onOpen,
    compact,
}: {
    dayKey: string;
    events: T[];
    onOpen: (event: T) => void;
    /** One of the days of a week: an empty day is only a line. */
    compact?: boolean;
}) {
    const c = usePalette();
    const isToday = key === dayKey(new Date());

    return (
        <View style={{ gap: space.sm }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    paddingHorizontal: space.xs,
                }}
            >
                <Text
                    accessibilityRole="header"
                    style={{
                        ...sf.uiBold,
                        fontSize: 16,
                        letterSpacing: -0.3,
                        color: isToday ? c.flame : c.text,
                    }}
                >
                    {longDate(key).replace(/ \d{4}$/, '')}
                    {isToday ? ', hari ini' : ''}
                </Text>
                {compact && events.length === 0 ? (
                    <Text style={{ ...sf.body, fontSize: 14, color: c.muted }}>
                        Kosong
                    </Text>
                ) : null}
            </View>
            {events.length === 0 && !compact ? (
                <Empty icon="calendar-clear-outline">
                    Tidak ada kegiatan di hari ini.
                </Empty>
            ) : null}
            {events.length > 0 ? (
                <View
                    style={{
                        borderRadius: 22,
                        overflow: 'hidden',
                        backgroundColor: c.card,
                    }}
                >
                    {events.map((event, index) => {
                        const [from, to] = times(event, key);

                        return (
                            <Pressable
                                key={event.id}
                                accessibilityRole="button"
                                onPress={() => {
                                    tap();
                                    onOpen(event);
                                }}
                                style={({ pressed }) => ({
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.md,
                                    paddingHorizontal: space.lg,
                                    paddingVertical: space.md,
                                    borderTopWidth: index
                                        ? StyleSheet.hairlineWidth
                                        : 0,
                                    borderTopColor: c.border,
                                    backgroundColor: pressed
                                        ? c.pressed
                                        : 'transparent',
                                })}
                            >
                                <View style={{ width: 48 }}>
                                    <Text
                                        style={{
                                            ...sf.uiBold,
                                            fontSize: 15,
                                            fontVariant: ['tabular-nums'],
                                            color: c.text,
                                        }}
                                    >
                                        {from}
                                    </Text>
                                    {to ? (
                                        <Text
                                            style={{
                                                ...sf.body,
                                                fontSize: 13,
                                                fontVariant: ['tabular-nums'],
                                                color: c.muted,
                                            }}
                                        >
                                            {to}
                                        </Text>
                                    ) : null}
                                </View>
                                <View
                                    style={{
                                        width: 4,
                                        alignSelf: 'stretch',
                                        borderRadius: 2,
                                        backgroundColor:
                                            event.state === 'past'
                                                ? c.tertiary
                                                : c.flame,
                                    }}
                                />
                                <View style={{ flex: 1, gap: 2 }}>
                                    <Text
                                        style={{
                                            ...sf.uiBold,
                                            fontSize: 16,
                                            lineHeight: 21,
                                            letterSpacing: -0.3,
                                            color: c.text,
                                        }}
                                    >
                                        {event.title}
                                    </Text>
                                    {event.placeLabel ? (
                                        <View
                                            style={{
                                                flexDirection: 'row',
                                                alignItems: 'center',
                                                gap: 5,
                                            }}
                                        >
                                            <Ionicons
                                                name={
                                                    event.platform
                                                        ? 'videocam-outline'
                                                        : 'location-outline'
                                                }
                                                size={14}
                                                color={c.muted}
                                            />
                                            <Text
                                                style={{
                                                    flex: 1,
                                                    ...sf.body,
                                                    fontSize: 14,
                                                    color: c.muted,
                                                }}
                                            >
                                                {event.placeLabel}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                                <Ionicons
                                    name="chevron-forward"
                                    size={17}
                                    color={c.tertiary}
                                />
                            </Pressable>
                        );
                    })}
                </View>
            ) : null}
        </View>
    );
}
