import { useEffect, useState } from 'react';

import { Loading, MenuList, Notice, Screen, Toggle } from '@/components/ui';
import { registerForPush, type Topics } from '@/lib/push';
import { useSession } from '@/lib/session';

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
    {
        key: 'live',
        title: 'Sedang live',
        text: 'Saat ibadah mulai disiarkan langsung.',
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

    if (loading)
        return (
            <Screen>
                <Loading />
            </Screen>
        );

    return (
        <Screen>
            {!topics ? (
                <Notice tone="error">
                    Notifikasi belum diizinkan. Buka Pengaturan ponsel ›
                    Aplikasi › GGP Elim › Notifikasi, lalu izinkan.
                </Notice>
            ) : (
                <MenuList
                    title="Kirim kabar tentang"
                    footer="Bisa diubah kapan saja."
                >
                    {labels
                        .filter((item) => !item.member || user)
                        .map((item) => (
                            <Toggle
                                key={item.key}
                                label={item.title}
                                hint={item.text}
                                value={topics[item.key]}
                                onChange={(value) =>
                                    void toggle(item.key, value)
                                }
                            />
                        ))}
                </MenuList>
            )}
        </Screen>
    );
}
