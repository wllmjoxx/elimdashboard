import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { SVGAttributes } from 'react';
import { cn } from '@/lib/utils';
import { logoVariants } from '@/modules/core/adaptive-logo';
import type { LogoVariants } from '@/modules/core/adaptive-logo';

/**
 * Logo of the branch: the picture uploaded in Admin › Cabang & Akses, or
 * the built-in GGP Elim flame mark when there is none. With "adaptive" on,
 * white parts turn dark on a light page and black parts turn white on a
 * dark page.
 */
export default function AppLogoIcon({
    className,
    ...props
}: SVGAttributes<SVGElement>) {
    const site = usePage().props.site;
    const logoUrl = site?.logoUrl ?? null;
    const adaptive = site?.logoAdaptive ?? true;
    const [variants, setVariants] = useState<LogoVariants | null>(null);

    useEffect(() => {
        if (!logoUrl || !adaptive) {
            return;
        }

        let live = true;
        void logoVariants(logoUrl).then((found) => live && setVariants(found));

        return () => {
            live = false;
        };
    }, [logoUrl, adaptive]);

    if (logoUrl && adaptive && variants && variants.light !== variants.dark) {
        return (
            <>
                <img
                    src={variants.light}
                    alt=""
                    aria-hidden="true"
                    className={cn('object-contain dark:hidden', className)}
                />
                <img
                    src={variants.dark}
                    alt=""
                    aria-hidden="true"
                    className={cn(
                        'hidden object-contain dark:block',
                        className,
                    )}
                />
            </>
        );
    }

    if (logoUrl) {
        return (
            <img
                src={logoUrl}
                alt=""
                aria-hidden="true"
                className={cn('object-contain', className)}
            />
        );
    }

    return (
        <svg
            {...props}
            className={className}
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <path d="M12.4 1.5c.5 3.1 2.3 4.9 4 6.7 1.7 1.8 3.1 3.8 3.1 6.6A7.5 7.5 0 0 1 12 22.3a7.5 7.5 0 0 1-7.5-7.5c0-2.6 1.2-4.6 2.8-6.1.1 1.9.9 3.3 2.4 4-.9-4.1.4-8.2 2.7-11.2Zm-.9 11.6c-1.6 1.3-2.6 2.8-2.6 4.6a3.1 3.1 0 0 0 6.2 0c0-1.5-.8-2.6-1.8-3.6-.4.8-1 1.3-1.8 1.4.3-.8.3-1.6 0-2.4Z" />
        </svg>
    );
}
