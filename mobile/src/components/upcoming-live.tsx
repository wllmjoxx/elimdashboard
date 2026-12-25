import { useEffect, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { sf } from '@/theme';

/** Days, hours, minutes and seconds left. */
function parts(ms: number) {
    const total = Math.max(0, Math.floor(ms / 1000));

    return [
        { value: Math.floor(total / 86400), label: 'HARI' },
        { value: Math.floor((total % 86400) / 3600), label: 'JAM' },
        { value: Math.floor((total % 3600) / 60), label: 'MENIT' },
        { value: total % 60, label: 'DETIK' },
    ];
}

const day = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Jakarta',
});
const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
});

/**
 * A scheduled broadcast, like the website: its cover behind a glass panel
 * with a big countdown. Calls onStart once the time has come, so the
 * screen can refresh and show the player.
 */
export function UpcomingLive({
    startsAt,
    thumbnail,
    onStart,
}: {
    startsAt: string;
    thumbnail: string | null;
    onStart?: () => void;
}) {
    const start = new Date(startsAt).getTime();
    const [now, setNow] = useState(Date.now());
    const started = now >= start;

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);

        return () => clearInterval(timer);
    }, []);

    // Past the start: ask for fresh data every minute until it is live.
    useEffect(() => {
        if (!started || !onStart) return;
        onStart();
        const timer = setInterval(onStart, 60_000);

        return () => clearInterval(timer);
    }, [started, onStart]);

    return (
        <View
            style={{
                aspectRatio: 16 / 9,
                borderRadius: 16,
                overflow: 'hidden',
                backgroundColor: '#121218',
            }}
        >
            {thumbnail ? (
                <Image
                    source={thumbnail}
                    contentFit="cover"
                    style={{ position: 'absolute', inset: 0 }}
                />
            ) : null}
            <View
                style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: 'rgba(0,0,0,0.45)',
                }}
            />
            <View
                style={{
                    flex: 1,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 12,
                }}
            >
                <BlurView
                    intensity={40}
                    tint="dark"
                    style={{
                        width: '100%',
                        alignItems: 'center',
                        gap: 8,
                        paddingVertical: 14,
                        borderRadius: 22,
                        overflow: 'hidden',
                        borderWidth: 1,
                        borderColor: 'rgba(255,255,255,0.2)',
                        backgroundColor: 'rgba(255,255,255,0.08)',
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            paddingHorizontal: 11,
                            paddingVertical: 4,
                            borderRadius: 99,
                            backgroundColor: 'rgba(255,255,255,0.15)',
                        }}
                    >
                        <View
                            style={{
                                width: 7,
                                height: 7,
                                borderRadius: 4,
                                backgroundColor: '#ff453a',
                            }}
                        />
                        <Text
                            style={{
                                ...sf.uiBold,
                                color: '#fff',
                                fontSize: 10,
                                letterSpacing: 2.4,
                            }}
                        >
                            SEGERA LIVE
                        </Text>
                    </View>
                    {started ? (
                        <Text
                            style={{ ...sf.black, color: '#fff', fontSize: 26 }}
                        >
                            Sebentar lagi dimulai
                        </Text>
                    ) : (
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                            {parts(start - now).map((part, index) => (
                                <View
                                    key={part.label}
                                    style={{ flexDirection: 'row', gap: 6 }}
                                >
                                    {index > 0 ? (
                                        <Text
                                            style={{
                                                ...sf.black,
                                                color: 'rgba(255,255,255,0.4)',
                                                fontSize: 32,
                                            }}
                                        >
                                            :
                                        </Text>
                                    ) : null}
                                    <View
                                        style={{
                                            width: 50,
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Text
                                            style={{
                                                ...sf.black,
                                                color: '#fff',
                                                fontSize: 36,
                                                lineHeight: 40,
                                                fontVariant: ['tabular-nums'],
                                            }}
                                        >
                                            {String(part.value).padStart(
                                                2,
                                                '0',
                                            )}
                                        </Text>
                                        <Text
                                            style={{
                                                ...sf.uiBold,
                                                color: 'rgba(255,255,255,0.65)',
                                                fontSize: 9,
                                                letterSpacing: 2,
                                            }}
                                        >
                                            {part.label}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}
                    <Text
                        style={{
                            ...sf.ui,
                            color: 'rgba(255,255,255,0.8)',
                            fontSize: 12,
                        }}
                    >
                        {day.format(start)} · {time.format(start)} WIB
                    </Text>
                </BlurView>
            </View>
        </View>
    );
}
