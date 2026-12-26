import { usePalette } from '@/theme';

import ground from '../../assets/icon-ground.json';

import { useAppConfig } from './config';

const OWN = require('../../assets/splash-icon.png') as number;

/**
 * The church's logo as uploaded in Admin; until it is here, or offline, the
 * one that came with the app. A white logo cannot be seen on a light page
 * (nor a dark one on a dark page): `tile` is the ground to put behind it.
 */
export function useLogo(onDark = false) {
    const c = usePalette();
    const config = useAppConfig().data;
    const url = config?.logoUrl ?? null;
    const forDark =
        url && config?.logoIsLight !== undefined
            ? config.logoIsLight
            : ground.color !== '#ffffff';

    return {
        source: url ?? OWN,
        placeholder: OWN,
        tile:
            forDark === (onDark || c.dark)
                ? null
                : forDark
                  ? ground.color === '#ffffff'
                      ? '#08080b'
                      : ground.color
                  : '#ffffff',
    };
}
