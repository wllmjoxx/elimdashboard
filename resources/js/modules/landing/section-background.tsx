import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type BackgroundFields = {
    background_url?: string | null;
    background_overlay?: number;
};

/**
 * Puts the picture Admin chose behind a homepage section, under a dark layer
 * so the white text stays readable. Without a picture the section is left as
 * it is. The section's own background is made transparent so the picture
 * shows, and dark colors are forced inside it.
 */
export function SectionBackground({
    content,
    children,
}: {
    content: BackgroundFields | undefined;
    children: ReactNode;
}) {
    if (!content?.background_url) {
        return <>{children}</>;
    }

    const overlay = Math.min(90, Math.max(0, content.background_overlay ?? 60));

    return (
        <div
            className={cn(
                'dark relative isolate bg-[#050507] text-band-fg',
                '[&>section]:bg-transparent [&>section]:bg-none',
            )}
        >
            <img
                src={content.background_url}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 -z-10 size-full object-cover"
            />
            <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-black"
                style={{ opacity: overlay / 100 }}
            />
            {children}
        </div>
    );
}
