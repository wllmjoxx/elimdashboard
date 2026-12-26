import { usePalette } from '@/theme';

import ground from '../../assets/icon-ground.json';

import { useAppConfig } from './config';

const OWN = require('../../assets/splash-icon.png') as number;
/** The same with its white (or black) parts turned (scripts/logo.mjs). */
const TURNED = require('../../assets/logo-turned.png') as number;
const OWN_IS_LIGHT = ground.color !== '#ffffff';

/**
 * The church's logo as uploaded in Admin; until it is here, or offline, the
 * one that came with the app.
 *
 * A white logo cannot be seen on a light page (nor a dark one on a dark
 * page). `tile` is the ground to put behind it there. With `bare` it gets
 * its white parts turned dark instead, and no ground.
 */
export function useLogo({
    onDark = false,
    bare = false,
}: { onDark?: boolean; bare?: boolean } = {}) {
    const c = usePalette();
    const config = useAppConfig().data;
    const url = config?.logoUrl ?? null;
    const dark = onDark || c.dark;
    const forDark = url ? (config?.logoIsLight ?? OWN_IS_LIGHT) : OWN_IS_LIGHT;
    const turned = url
        ? (config?.logoThemed?.[dark ? 'dark' : 'light'] ?? null)
        : forDark === dark
          ? null
          : TURNED;
    const own = bare && OWN_IS_LIGHT !== dark ? TURNED : OWN;

    if (bare && turned) {
        return { source: turned, placeholder: own, tile: null };
    }

    return {
        source: url ?? OWN,
        placeholder: own,
        tile:
            forDark === dark
                ? null
                : forDark
                  ? OWN_IS_LIGHT
                      ? ground.color
                      : '#08080b'
                  : '#ffffff',
    };
}
