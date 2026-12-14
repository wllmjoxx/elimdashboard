import { useLayoutEffect } from 'react';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import type { BreadcrumbItem } from '@/types';

export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    // Admin tokens live under html.admin so dialogs portalled to <body>
    // share the look; the public site never has the class.
    useLayoutEffect(() => {
        document.documentElement.classList.add('admin');

        return () => document.documentElement.classList.remove('admin');
    }, []);

    return (
        <AppLayoutTemplate breadcrumbs={breadcrumbs}>
            {children}
        </AppLayoutTemplate>
    );
}
