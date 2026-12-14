import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Body, Heading, Loading, Notice, Panel, Screen } from '@/components/ui';
import { registerForPush, type Topics } from '@/lib/push';
import { useSession } from '@/lib/session';
import { space, usePalette } from '@/theme';

const labels: {
    key: keyof Topics;
    title: string;
    text: string;
    member?: boolean;
}[] = [
    {
        key: 'devotionals',
        title: 'Renungan harian',
        text: 'Setiap pagi saat renungan baru terbit.',
    },
    {
        key: 'announcements',
        title: 'Pengumuman',
        text: 'Pengumuman gereja di hari tayangnya.',
    },
    { key: 'events', title: 'Kegiatan', text: 'Saat kegiatan baru diumumkan.' },
    {
        key: 'prayer',
        title: 'Pokok doa saya',
        text: 'Saat Tim Doa sudah mendoakan pokok doa Anda.',
        member: true,
    },
];

export default function NotificationSettingsScreen() {
    const c = usePalette();
    const { user } = useSession();
    const [topics, setTopics] = useState<Topics | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        void registerForPush().then((result) => {
            setTopics(result);
            setLoading(false);
        });
    }, []);

    const toggle = async (key: keyof Topics, value: boolean) => {
        setTopics((current) =>
            current ? { ...current, [key]: value } : current,
        );
        const saved = await registerForPush({ [key]: value });

        if (saved) {
            setTopics(saved);
        }
    };

    if (loading) return <Loading />;

    return (
        <Screen>
            <Heading size={22}>Notifikasi</Heading>
            {!topics ? (
                <Notice tone="error">
                    Notifikasi belum diizinkan. Buka Pengaturan ponsel ›
                    Aplikasi › GGP Elim › Notifikasi, lalu izinkan.
                </Notice>
            ) : (
                labels
                    .filter((item) => !item.member || user)
                    .map((item) => (
                        <Panel key={item.key}>
                            <View
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: space.md,
                                }}
                            >
                                <View style={{ flex: 1, gap: space.xs }}>
                                    <Body>{item.title}</Body>
                                    <Body muted size={13}>
                                        {item.text}
                                    </Body>
                                </View>
                                <Switch
                                    value={topics[item.key]}
                                    onValueChange={(value) =>
                                        void toggle(item.key, value)
                                    }
                                    trackColor={{ true: c.flame }}
                                />
                            </View>
                        </Panel>
                    ))
            )}
        </Screen>
    );
}
