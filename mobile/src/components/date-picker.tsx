import Ionicons from '@expo/vector-icons/Ionicons';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { radius, sf, space, usePalette } from '@/theme';

import { Sheet } from './sheet';
import { tap } from './tap';
import { Button, useOnCard } from './ui';

// Dates travel as "2027-01-10" and times as "08:00", like the server's.

const MONTHS = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
];
const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const two = (value: number) => String(value).padStart(2, '0');

/** Local calendar day, never shifted by a time zone. */
export function dayKey(date: Date): string {
    return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function longDate(key: string): string {
    const [year, month, day] = key.split('-').map(Number);

    return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1).toLocaleDateString(
        'id-ID',
        { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
    );
}

export function monthName(key: string): string {
    return MONTHS[Number(key.slice(5, 7)) - 1] ?? '';
}

export function shortDate(key: string): string {
    const [year, month, day] = key.split('-').map(Number);

    return `${day} ${MONTHS[(month ?? 1) - 1]?.slice(0, 3)} ${year}`;
}

/**
 * Month calendar. Tap the month's name to pick another month or year, then
 * tap a day. With `to` it picks a range: first and last day.
 */
export function Calendar({
    from,
    to,
    range = false,
    min,
    max,
    marks = [],
    allowed,
    onChange,
}: {
    from: string | null;
    to?: string | null;
    range?: boolean;
    min?: string;
    max?: string;
    /** Days with a dot (services of the team). */
    marks?: string[];
    /** Days that may be chosen (default: all between min and max). */
    allowed?: (key: string) => boolean;
    onChange: (from: string, to: string) => void;
}) {
    const c = usePalette();
    const [start] = useState(() => {
        const first = from ?? min ?? dayKey(new Date());
        if (from || !allowed) return first;

        // Open where something can be chosen, not at a month that is full.
        const day = new Date(`${first}T00:00:00`);
        for (let i = 0; i < 366; i++) {
            if (allowed(dayKey(day))) return dayKey(day);
            day.setDate(day.getDate() + 1);
        }

        return first;
    });
    const [year, setYear] = useState(Number(start.slice(0, 4)));
    const [month, setMonth] = useState(Number(start.slice(5, 7)) - 1);
    const [view, setView] = useState<'days' | 'months' | 'years'>('days');
    const today = dayKey(new Date());

    const move = (step: number) => {
        if (view === 'years') return setYear(year + step * 12);
        if (view === 'months') return setYear(year + step);

        const next = new Date(year, month + step, 1);
        setYear(next.getFullYear());
        setMonth(next.getMonth());
    };

    const pick = (key: string) => {
        tap();

        if (!range) return onChange(key, key);

        // A finished range (or an earlier day) starts a new one.
        if (!from || (to && to !== from) || key < from) {
            onChange(key, key);
        } else {
            onChange(from, key);
        }
    };

    const blanks = (new Date(year, month, 1).getDay() + 6) % 7;
    const length = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [
        ...Array.from({ length: blanks }, () => null),
        ...Array.from({ length }, (_, i) => i + 1),
    ];
    while (cells.length % 7) cells.push(null);
    const firstYear = year - (year % 12);

    const arrow = (step: 1 | -1) => (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={step > 0 ? 'Berikutnya' : 'Sebelumnya'}
            onPress={() => {
                tap();
                move(step);
            }}
            style={({ pressed }) => ({
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? c.pressed : c.fill,
            })}
        >
            <Ionicons
                name={step > 0 ? 'chevron-forward' : 'chevron-back'}
                size={19}
                color={c.text}
            />
        </Pressable>
    );

    const tile = (
        key: number,
        label: string,
        active: boolean,
        onPress: () => void,
    ) => (
        <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() => {
                tap();
                onPress();
            }}
            style={({ pressed }) => ({
                width: '31.5%',
                height: 48,
                borderRadius: radius.field,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active
                    ? c.flame
                    : pressed
                      ? c.pressed
                      : c.fill,
            })}
        >
            <Text
                style={{
                    ...(active ? sf.uiBold : sf.ui),
                    fontSize: 15,
                    color: active ? c.onFlame : c.text,
                }}
            >
                {label}
            </Text>
        </Pressable>
    );

    return (
        <View
            style={{
                gap: space.md,
                padding: space.md,
                borderRadius: 22,
                backgroundColor: c.card,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                }}
            >
                {arrow(-1)}
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Pilih bulan dan tahun"
                    onPress={() => {
                        tap();
                        setView(
                            view === 'days'
                                ? 'months'
                                : view === 'months'
                                  ? 'years'
                                  : 'days',
                        );
                    }}
                    style={({ pressed }) => ({
                        flex: 1,
                        height: 40,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                        opacity: pressed ? 0.5 : 1,
                    })}
                >
                    <Text
                        style={{
                            ...sf.uiBold,
                            fontSize: 17,
                            letterSpacing: -0.3,
                            color: c.text,
                        }}
                    >
                        {view === 'days'
                            ? `${MONTHS[month]} ${year}`
                            : view === 'months'
                              ? year
                              : `${firstYear}–${firstYear + 11}`}
                    </Text>
                    {view === 'years' ? null : (
                        <Ionicons
                            name="chevron-down"
                            size={15}
                            color={c.muted}
                        />
                    )}
                </Pressable>
                {arrow(1)}
            </View>

            {view === 'days' ? (
                <View>
                    <View style={{ flexDirection: 'row', marginBottom: 4 }}>
                        {DAYS.map((day) => (
                            <Text
                                key={day}
                                style={{
                                    flex: 1,
                                    ...sf.ui,
                                    fontSize: 12,
                                    textAlign: 'center',
                                    color: c.muted,
                                }}
                            >
                                {day}
                            </Text>
                        ))}
                    </View>
                    {Array.from({ length: cells.length / 7 }, (_, week) => (
                        <View key={week} style={{ flexDirection: 'row' }}>
                            {cells
                                .slice(week * 7, week * 7 + 7)
                                .map((day, column) => {
                                    if (!day)
                                        return (
                                            <View
                                                key={column}
                                                style={{ flex: 1, height: 44 }}
                                            />
                                        );

                                    const key = `${year}-${two(month + 1)}-${two(day)}`;
                                    const end = to ?? from;
                                    const edge = key === from || key === end;
                                    const inside =
                                        !!from &&
                                        !!end &&
                                        key >= from &&
                                        key <= end;
                                    const off =
                                        (!!min && key < min) ||
                                        (!!max && key > max) ||
                                        (!!allowed && !allowed(key));

                                    return (
                                        <Pressable
                                            key={column}
                                            accessibilityRole="button"
                                            accessibilityLabel={longDate(key)}
                                            accessibilityState={{
                                                selected: inside,
                                                disabled: off,
                                            }}
                                            disabled={off}
                                            onPress={() => pick(key)}
                                            style={{
                                                flex: 1,
                                                height: 44,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                opacity: off ? 0.28 : 1,
                                            }}
                                        >
                                            {inside && from !== end ? (
                                                <View
                                                    style={[
                                                        StyleSheet.absoluteFill,
                                                        {
                                                            marginVertical: 3,
                                                            backgroundColor:
                                                                c.flameSoft,
                                                            left:
                                                                key === from
                                                                    ? '50%'
                                                                    : 0,
                                                            right:
                                                                key === end
                                                                    ? '50%'
                                                                    : 0,
                                                        },
                                                    ]}
                                                />
                                            ) : null}
                                            <View
                                                // Android keeps square corners
                                                // when a clear view gets a fill.
                                                key={edge ? 'on' : 'off'}
                                                style={{
                                                    width: 38,
                                                    height: 38,
                                                    borderRadius: 19,
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    backgroundColor: edge
                                                        ? c.flame
                                                        : 'transparent',
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        ...(edge ||
                                                        key === today
                                                            ? sf.uiBold
                                                            : sf.body),
                                                        fontSize: 16,
                                                        color: edge
                                                            ? c.onFlame
                                                            : key === today
                                                              ? c.flame
                                                              : c.text,
                                                    }}
                                                >
                                                    {day}
                                                </Text>
                                                {marks.includes(key) ? (
                                                    <View
                                                        style={{
                                                            position:
                                                                'absolute',
                                                            bottom: 4,
                                                            width: 4,
                                                            height: 4,
                                                            borderRadius: 2,
                                                            backgroundColor:
                                                                edge
                                                                    ? c.onFlame
                                                                    : c.flame,
                                                        }}
                                                    />
                                                ) : null}
                                            </View>
                                        </Pressable>
                                    );
                                })}
                        </View>
                    ))}
                </View>
            ) : (
                <View
                    style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        rowGap: space.sm,
                    }}
                >
                    {view === 'months'
                        ? MONTHS.map((name, index) =>
                              tile(index, name, index === month, () => {
                                  setMonth(index);
                                  setView('days');
                              }),
                          )
                        : Array.from({ length: 12 }, (_, i) =>
                              tile(
                                  i,
                                  String(firstYear + i),
                                  firstYear + i === year,
                                  () => {
                                      setYear(firstYear + i);
                                      setView('months');
                                  },
                              ),
                          )}
                </View>
            )}
        </View>
    );
}

/** A filled field that opens a picker instead of the keyboard. */
export function PickerField({
    label,
    shown,
    placeholder,
    icon,
    error,
    onPress,
}: {
    label: string;
    shown: string | null;
    placeholder: string;
    icon: keyof typeof Ionicons.glyphMap;
    error?: string;
    onPress: () => void;
}) {
    const c = usePalette();
    const onCard = useOnCard();

    return (
        <View style={{ gap: space.sm }}>
            <Text
                style={{
                    ...sf.ui,
                    fontSize: 14,
                    letterSpacing: -0.1,
                    color: c.text,
                    marginLeft: 2,
                }}
            >
                {label}
            </Text>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${label}: ${shown ?? placeholder}`}
                onPress={() => {
                    tap();
                    onPress();
                }}
                style={({ pressed }) => ({
                    height: 50,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.sm,
                    paddingHorizontal: space.lg,
                    borderRadius: radius.field,
                    borderWidth: 1.5,
                    borderColor: error ? c.cross : 'transparent',
                    backgroundColor: pressed
                        ? c.pressed
                        : onCard
                          ? c.fill
                          : c.card,
                })}
            >
                <Text
                    numberOfLines={1}
                    style={{
                        flex: 1,
                        ...sf.body,
                        fontSize: 17,
                        letterSpacing: -0.3,
                        color: shown ? c.text : c.muted,
                    }}
                >
                    {shown ?? placeholder}
                </Text>
                <Ionicons name={icon} size={19} color={c.muted} />
            </Pressable>
            {error ? (
                <Text style={{ ...sf.body, fontSize: 14, color: c.cross }}>
                    {error}
                </Text>
            ) : null}
        </View>
    );
}

/** Two buttons under a picker; "Hapus" only when a value may be empty. */
function PickerButtons({
    onClear,
    onSave,
    disabled,
}: {
    onClear?: () => void;
    onSave: () => void;
    disabled?: boolean;
}) {
    return (
        <Row>
            {onClear ? (
                <Button title="Hapus" variant="outline" onPress={onClear} />
            ) : null}
            <Button title="Pilih" disabled={disabled} onPress={onSave} />
        </Row>
    );
}

function Row({ children }: { children: ReactNode }) {
    return (
        <View style={{ flexDirection: 'row', gap: space.md }}>
            {(Array.isArray(children) ? children : [children])
                .filter(Boolean)
                .map((child, index) => (
                    <View key={index} style={{ flex: 1 }}>
                        {child}
                    </View>
                ))}
        </View>
    );
}

/** Date picked on a calendar. */
export function DateField({
    label,
    value,
    onChangeText,
    error,
    optional,
    min,
    max,
}: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    error?: string;
    /** May stay empty. */
    optional?: boolean;
    min?: string;
    max?: string;
}) {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState<string | null>(null);
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(value);

    return (
        <>
            <PickerField
                label={label}
                shown={valid ? longDate(value) : null}
                placeholder={optional ? 'Opsional' : 'Pilih tanggal'}
                icon="calendar-outline"
                error={error}
                onPress={() => {
                    setDraft(valid ? value : null);
                    setOpen(true);
                }}
            />
            <Sheet
                open={open}
                onClose={() => setOpen(false)}
                title={label}
                detail={draft ? longDate(draft) : 'Belum dipilih'}
                footer={
                    <PickerButtons
                        disabled={!draft}
                        onClear={
                            optional && valid
                                ? () => {
                                      onChangeText('');
                                      setOpen(false);
                                  }
                                : undefined
                        }
                        onSave={() => {
                            onChangeText(draft ?? '');
                            setOpen(false);
                        }}
                    />
                }
            >
                <Calendar
                    from={draft}
                    min={min}
                    max={max}
                    onChange={setDraft}
                />
            </Sheet>
        </>
    );
}

const HOURS = Array.from({ length: 24 }, (_, i) => two(i));
const MINUTES = Array.from({ length: 12 }, (_, i) => two(i * 5));

/** Time picked from hours and minutes. */
export function TimeField({
    label,
    value,
    onChangeText,
    error,
    optional,
}: {
    label: string;
    value: string;
    onChangeText: (value: string) => void;
    error?: string;
    optional?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [hour, setHour] = useState('08');
    const [minute, setMinute] = useState('00');
    const match = /^(\d{2}):(\d{2})/.exec(value);
    // A time like 07:12 that was set on the website stays selectable.
    const minutes = MINUTES.includes(minute)
        ? MINUTES
        : [...MINUTES, minute].sort();

    return (
        <>
            <PickerField
                label={label}
                shown={match ? `${match[1]}.${match[2]} WIB` : null}
                placeholder={optional ? 'Opsional' : 'Pilih jam'}
                icon="time-outline"
                error={error}
                onPress={() => {
                    setHour(match?.[1] ?? '08');
                    setMinute(match?.[2] ?? '00');
                    setOpen(true);
                }}
            />
            <Sheet
                open={open}
                onClose={() => setOpen(false)}
                title={label}
                detail={`${hour}.${minute} WIB`}
                footer={
                    <PickerButtons
                        onClear={
                            optional && match
                                ? () => {
                                      onChangeText('');
                                      setOpen(false);
                                  }
                                : undefined
                        }
                        onSave={() => {
                            onChangeText(`${hour}:${minute}`);
                            setOpen(false);
                        }}
                    />
                }
            >
                <View style={{ flexDirection: 'row', gap: space.md }}>
                    <Wheel
                        title="Jam"
                        options={HOURS}
                        value={hour}
                        onChange={setHour}
                    />
                    <Wheel
                        title="Menit"
                        options={minutes}
                        value={minute}
                        onChange={setMinute}
                    />
                </View>
            </Sheet>
        </>
    );
}

const WHEEL_ROW = 44;

function Wheel({
    title,
    options,
    value,
    onChange,
}: {
    title: string;
    options: string[];
    value: string;
    onChange: (value: string) => void;
}) {
    const c = usePalette();

    return (
        <View style={{ flex: 1, gap: space.sm }}>
            <Text
                style={{
                    ...sf.ui,
                    fontSize: 14,
                    textAlign: 'center',
                    color: c.muted,
                }}
            >
                {title}
            </Text>
            <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator={false}
                contentOffset={{
                    x: 0,
                    y: Math.max(0, (options.indexOf(value) - 2) * WHEEL_ROW),
                }}
                contentContainerStyle={{ padding: 4 }}
                style={{
                    height: WHEEL_ROW * 5 + 8,
                    borderRadius: 22,
                    backgroundColor: c.card,
                }}
            >
                {options.map((option) => {
                    const active = option === value;

                    return (
                        <Pressable
                            key={option}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            accessibilityLabel={`${title} ${option}`}
                            onPress={() => {
                                tap();
                                onChange(option);
                            }}
                            style={{
                                height: WHEEL_ROW,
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
                                    ...(active ? sf.uiBold : sf.body),
                                    fontSize: 20,
                                    fontVariant: ['tabular-nums'],
                                    color: active ? c.onFlame : c.text,
                                }}
                            >
                                {option}
                            </Text>
                        </Pressable>
                    );
                })}
            </ScrollView>
        </View>
    );
}
