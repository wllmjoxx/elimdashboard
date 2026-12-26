import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { allow, type Need, useMissing } from '@/lib/permissions';
import { usePortal, useServiceHome } from '@/lib/portal';
import { registerForPush } from '@/lib/push';
import { useSession } from '@/lib/session';

import { Sheet } from './sheet';
import { Button, MenuItem, MenuList } from './ui';

const about = {
    notifications: {
        icon: 'notifications-outline',
        title: 'Notifikasi',
        detail: 'Kabar dan jadwal',
    },
    location: {
        icon: 'location-outline',
        title: 'Lokasi',
        detail: 'Untuk absen',
    },
} as const;

/** Away longer than this counts as opening the app anew. */
const AWAY = 60 * 60_000;

/**
 * At every opening of the app: what the phone does not allow yet, each with
 * its button. Location is only for those who check in at church.
 */
export function PermissionSheet() {
    const { ready, user } = useSession();
    const { placed } = usePortal();
    const home = useServiceHome();
    const path = usePathname();
    const [closed, setClosed] = useState(false);
    const left = useRef<number | null>(null);
    const serves = (home.data?.teams.length ?? 0) > 0;
    const { missing, check } = useMissing(
        serves ? ['notifications', 'location'] : ['notifications'],
    );

    useEffect(() => {
        const listener = AppState.addEventListener('change', (state) => {
            if (state === 'background') left.current = Date.now();

            if (state === 'active' && left.current) {
                if (Date.now() - left.current > AWAY) setClosed(false);
                left.current = null;
            }
        });

        return () => listener.remove();
    }, []);

    // After the start: the choice of access and signing in come first.
    const waiting =
        !ready ||
        !placed ||
        (!!user && home.isPending) ||
        ['/akses', '/masuk', '/daftar'].includes(path);

    const press = async (need: Need) => {
        const allowed = await allow(need);

        if (allowed && need === 'notifications') void registerForPush();

        await check();
    };

    return (
        <Sheet
            open={!waiting && !closed && !!missing?.length}
            onClose={() => setClosed(true)}
            title="Izin aplikasi"
            footer={
                <Button
                    title="Nanti"
                    variant="outline"
                    onPress={() => setClosed(true)}
                />
            }
        >
            <MenuList>
                {(missing ?? []).map((need) => (
                    <MenuItem
                        key={need}
                        icon={about[need].icon}
                        title={about[need].title}
                        detail={about[need].detail}
                        accessory={
                            <Button
                                size="sm"
                                title="Izinkan"
                                onPress={() => void press(need)}
                            />
                        }
                    />
                ))}
            </MenuList>
        </Sheet>
    );
}
