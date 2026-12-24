import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FlameMark, tap } from '@/components/ui';
import { type AppMode, useMode } from '@/lib/mode';
import { ember, fonts, radius, space, type } from '@/theme';

const choices: {
    mode: AppMode;
    title: string;
    text: string;
    icon: keyof typeof Ionicons.glyphMap;
    tint: [string, string];
}[] = [
    {
        mode: 'jemaat',
        title: 'Jemaat',
        text: 'Renungan, kegiatan, jadwal ibadah dan pokok doa. Tanpa perlu masuk.',
        icon: 'people',
        tint: ['#fb923c', '#ea580c'],
    },
    {
        mode: 'staf',
        title: 'Staf',
        text: 'Dasbor admin: konten, pelayanan dan data jemaat. Perlu masuk.',
        icon: 'grid',
        tint: ['#a78bfa', '#7c3aed'],
    },
];

/**
 * First screen after install: open the app as Jemaat or as Staf, on the
 * church's dark ember band like the website's welcome.
 */
export default function StartScreen() {
    const { open } = useMode();

    return (
        <View style={{ flex: 1, backgroundColor: ember.base }}>
            <Light color={ember.glowA} size={460} left={-200} bottom={-160} />
            <Light color={ember.glowB} size={380} right={-170} top={-140} />
            <Light color={ember.glowC} size={260} right={-80} bottom={120} />
            <SafeAreaView style={{ flex: 1 }}>
                <View
                    style={{
                        flex: 1,
                        padding: space.xl,
                        justifyContent: 'space-between',
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: space.sm + 2,
                            marginTop: space.md,
                        }}
                    >
                        <View
                            style={{
                                width: 44,
                                height: 44,
                                borderRadius: 22,
                                borderWidth: 1,
                                borderColor: 'rgba(255,255,255,0.22)',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <FlameMark size={24} />
                        </View>
                        <View>
                            <Text
                                style={{
                                    fontFamily: fonts.black,
                                    fontSize: 18,
                                    color: ember.text,
                                }}
                            >
                                GGP ELIM
                            </Text>
                            <Text
                                style={[
                                    type.label,
                                    { fontSize: 9, color: ember.muted },
                                ]}
                            >
                                Rumah Kasih Karunia
                            </Text>
                        </View>
                    </View>

                    <View style={{ gap: space.sm }}>
                        <Text style={[type.label, { color: ember.accent }]}>
                            Gereja Gerakan Pentakosta · Ciputat
                        </Text>
                        <Text
                            accessibilityRole="header"
                            style={{
                                fontFamily: fonts.black,
                                fontSize: 58,
                                lineHeight: 54,
                                letterSpacing: -2.4,
                                color: ember.text,
                            }}
                        >
                            {'Selamat\nDatang'}
                        </Text>
                        <Text
                            style={{
                                fontFamily: fonts.uiBold,
                                fontSize: 16,
                                color: ember.text,
                            }}
                        >
                            di GGP ELIM Rumah Kasih Karunia
                        </Text>
                    </View>

                    <View style={{ gap: space.md }}>
                        <Text style={[type.label, { color: ember.muted }]}>
                            Masuk sebagai
                        </Text>
                        {choices.map((choice) => (
                            <Pressable
                                key={choice.mode}
                                accessibilityRole="button"
                                accessibilityLabel={`Masuk sebagai ${choice.title}`}
                                onPress={() => {
                                    tap();
                                    void open(choice.mode);
                                }}
                                style={({ pressed }) => ({
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.lg,
                                    padding: space.lg,
                                    borderRadius: radius.card,
                                    backgroundColor: 'rgba(255,255,255,0.07)',
                                    borderWidth: 1,
                                    borderColor: 'rgba(255,255,255,0.14)',
                                    transform: [{ scale: pressed ? 0.98 : 1 }],
                                })}
                            >
                                <LinearGradient
                                    colors={choice.tint}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 1 }}
                                    style={{
                                        width: 56,
                                        height: 56,
                                        borderRadius: 28,
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                    }}
                                >
                                    <Ionicons
                                        name={choice.icon}
                                        size={26}
                                        color="#ffffff"
                                    />
                                </LinearGradient>
                                <View style={{ flex: 1, gap: 2 }}>
                                    <Text
                                        style={{
                                            fontFamily: fonts.display,
                                            fontSize: 22,
                                            letterSpacing: -0.6,
                                            color: ember.text,
                                        }}
                                    >
                                        {choice.title}
                                    </Text>
                                    <Text
                                        style={{
                                            fontFamily: fonts.body,
                                            fontSize: 14,
                                            lineHeight: 19,
                                            color: ember.muted,
                                        }}
                                    >
                                        {choice.text}
                                    </Text>
                                </View>
                                <Ionicons
                                    name="arrow-forward"
                                    size={22}
                                    color={ember.text}
                                />
                            </Pressable>
                        ))}
                        <Text
                            style={{
                                fontFamily: fonts.body,
                                fontSize: 13,
                                color: ember.muted,
                                textAlign: 'center',
                                marginTop: space.xs,
                            }}
                        >
                            Bisa diganti kapan saja di Pengaturan.
                        </Text>
                    </View>
                </View>
            </SafeAreaView>
        </View>
    );
}

/** Soft round light on the band. */
function Light({
    color,
    size,
    ...place
}: {
    color: string;
    size: number;
    left?: number;
    right?: number;
    top?: number;
    bottom?: number;
}) {
    return (
        <View
            pointerEvents="none"
            style={{
                position: 'absolute',
                width: size,
                height: size,
                alignItems: 'center',
                justifyContent: 'center',
                ...place,
            }}
        >
            {RINGS.map((scale) => (
                <View
                    key={scale}
                    style={{
                        position: 'absolute',
                        width: size * scale,
                        height: size * scale,
                        borderRadius: size,
                        backgroundColor: color,
                        opacity: 0.11,
                    }}
                />
            ))}
        </View>
    );
}

// Many faint rings read as one soft light (no blur needed).
const RINGS = Array.from({ length: 14 }, (_, i) => 1 - i * 0.065);
