import { Head } from '@inertiajs/react';
import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type Church = {
    id: number;
    name: string;
    slug: string;
    address: string | null;
    whatsapp: string | null;
    isActive: boolean;
    usersCount: number;
};

type Role = {
    name: string;
    label: string;
    permissions: string[];
};

type Props = {
    churches: Church[];
    roles: Role[];
};

export default function CoreIndex({ churches, roles }: Props) {
    const [tab, setTab] = useState<'cabang' | 'akses'>('cabang');

    return (
        <>
            <Head title="Cabang & Akses" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader icon={Building2} title="Cabang & Akses">
                    <SegmentedTabs
                        tabs={[
                            { key: 'cabang', title: 'Cabang' },
                            { key: 'akses', title: 'Hak akses' },
                        ]}
                        value={tab}
                        onChange={setTab}
                    />
                </PageHeader>
                {tab === 'cabang' && (
                    <section className="flex flex-col gap-4">
                        {churches.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                Belum ada cabang.
                            </p>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2">
                                {churches.map((church) => (
                                    <Card key={church.id}>
                                        <CardHeader>
                                            <div className="flex items-start justify-between gap-2">
                                                <CardTitle>
                                                    {church.name}
                                                </CardTitle>
                                                <Badge
                                                    variant={
                                                        church.isActive
                                                            ? 'secondary'
                                                            : 'outline'
                                                    }
                                                >
                                                    {church.isActive
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </Badge>
                                            </div>
                                            <CardDescription>
                                                {church.address ??
                                                    'Alamat belum diisi'}
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
                                            <span>
                                                {church.usersCount} akun
                                                terdaftar
                                            </span>
                                            {church.whatsapp && (
                                                <span>
                                                    WA {church.whatsapp}
                                                </span>
                                            )}
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {tab === 'akses' && (
                    <section className="flex flex-col gap-4">
                        <p className="text-sm text-muted-foreground">
                            Superadmin bekerja lintas cabang, role lain hanya di
                            cabangnya.
                        </p>
                        <div className="overflow-x-auto panel p-0">
                            <table className="w-full text-sm">
                                <thead className="border-b text-left text-xs text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">
                                            Role
                                        </th>
                                        <th className="px-4 py-3 font-medium">
                                            Hak akses
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {roles.map((role) => (
                                        <tr
                                            key={role.name}
                                            className="border-t align-top"
                                        >
                                            <td className="px-4 py-3 font-medium whitespace-nowrap">
                                                {role.label}
                                            </td>
                                            <td className="px-4 py-3">
                                                <RolePermissions
                                                    permissions={
                                                        role.permissions
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}

function RolePermissions({ permissions }: { permissions: string[] }) {
    if (permissions.includes('*')) {
        return <span>Semua hak akses</span>;
    }

    if (permissions.length === 0) {
        return (
            <span className="text-muted-foreground">
                Hanya data miliknya sendiri
            </span>
        );
    }

    return (
        <div className="flex flex-wrap gap-1">
            {permissions.map((permission) => (
                <Badge key={permission} variant="outline">
                    <code>{permission}</code>
                </Badge>
            ))}
        </div>
    );
}

CoreIndex.layout = {
    breadcrumbs: [{ title: 'Cabang & Akses', href: '/admin/core' }],
};
