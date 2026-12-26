import { LinearGradient } from 'expo-linear-gradient';

import { usePalette } from '@/theme';

const FADE = 34;

/**
 * What scrolls away at the top goes out of sight before it comes behind the
 * clock or a title: closed for `solid` px, then it fades within a few px.
 */
export function TopVeil({ solid }: { solid: number }) {
    const c = usePalette();
    const page = c.dark ? '0,0,0' : '242,242,247';
    const height = solid + FADE;

    return (
        <LinearGradient
            pointerEvents="none"
            colors={[
                `rgb(${page})`,
                `rgb(${page})`,
                `rgba(${page},0.72)`,
                `rgba(${page},0)`,
            ]}
            locations={[0, solid / height, (solid + FADE * 0.4) / height, 1]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, height }}
        />
    );
}
