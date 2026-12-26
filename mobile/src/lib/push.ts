import * as Application from 'expo-application';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from './api';
import { isAllowed } from './permissions';

let pushToken: string | null = null;

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export function currentPushToken(): string | null {
    return pushToken;
}

export type Topics = Record<
    'devotionals' | 'announcements' | 'events' | 'prayer' | 'live',
    boolean
>;

/**
 * Tells the server where to send push messages, once the phone allows it. Safe to call often: the server updates the same row.
 */
export async function registerForPush(
    topics?: Partial<Topics>,
): Promise<Topics | null> {
    if (!Device.isDevice || Platform.OS === 'web') {
        return null;
    }

    try {
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'Umum',
                importance: Notifications.AndroidImportance.DEFAULT,
            });
        }

        // Asked for by the sheet at the start, not here.
        if (!(await isAllowed('notifications'))) {
            return null;
        }

        const projectId = Constants.expoConfig?.extra?.eas?.projectId as
            | string
            | undefined;
        pushToken = (await Notifications.getExpoPushTokenAsync({ projectId }))
            .data;

        const response = await api<{ topics: Topics }>('/device', {
            method: 'PUT',
            body: {
                push_token: pushToken,
                platform: Platform.OS,
                app_version: Application.nativeApplicationVersion,
                ...(topics ? { topics } : {}),
            },
        });

        return response.topics;
    } catch {
        return null;
    }
}
