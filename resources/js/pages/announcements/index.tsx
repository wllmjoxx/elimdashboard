import { Head, Link, router } from '@inertiajs/react';
import {
    ExternalLink,
    Megaphone,
    Pencil,
    Pin,
    Plus,
    Trash2,
} from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { create, destroy, edit } from '@/routes/announcements';

type Row = {
    id: number;
    title: string;
    excerpt: string;
    isPinned: boolean;
    state: 'Draf' | 'Terjadwal' | 'Berakhir' | 'Tayang';
    publishedLabel: string;
    expiresLabel: string | null;
    url: string;
};

type Props = {
    announcements: Row[];
    flash: string | null;
};

/** Admin › Pengumuman: announcements of the branch, pinned first. */
export default function AnnouncementsIndex({ announcements, flash }: Props) {
    return (
        <>
            <Head title="Pengumuman" />
            <div className="flex flex-1 flex-col gap-6 p-6">
                <PageHeader
                    icon={Megaphone}
                    title="Pengumuman"
                    description="Tampil di situs sesuai tanggal tayang. Yang disematkan selalu paling atas."
                    actions={
                        <>
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus />
                                    Pengumuman baru
                                </Link>
                            </Button>
                        </>
                    }
                />

                {flash && (
                    <p
                        role="status"
                        className="rounded-lg border border-border bg-card px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}

                {announcements.length === 0 ? (
                    <EmptyState
                        icon={Megaphone}
                        title="Belum ada pengumuman"
                        description="Pengumuman yang Anda buat tampil di situs dan app jemaat."
                        action={
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus />
                                    Pengumuman baru
                                </Link>
                            </Button>
                        }
                    />
                ) : (
                    <ul className="grid gap-3">
                        {announcements.map((item) => (
                            <li
                                key={item.id}
                                className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant={
                                                item.state === 'Tayang'
                                                    ? 'default'
                                                    : 'outline'
                                            }
                                        >
                                            {item.state}
                                        </Badge>
                                        {item.isPinned && (
                                            <Badge variant="secondary">
                                                <Pin className="size-3" />
                                                Disematkan
                                            </Badge>
                                        )}
                                        <span className="text-xs text-muted-foreground">
                                            {item.publishedLabel}
                                            {item.expiresLabel &&
                                                ` – ${item.expiresLabel}`}
                                        </span>
                                    </div>
                                    <p className="mt-2 truncate font-display text-lg font-bold tracking-tight">
                                        {item.title}
                                    </p>
                                    <p className="line-clamp-1 text-sm text-muted-foreground">
                                        {item.excerpt}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1">
                                    {item.state === 'Tayang' && (
                                        <Button
                                            asChild
                                            size="icon"
                                            variant="ghost"
                                            aria-label="Lihat di situs"
                                        >
                                            <a
                                                href={item.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                <ExternalLink />
                                            </a>
                                        </Button>
                                    )}
                                    <Button
                                        asChild
                                        size="icon"
                                        variant="ghost"
                                        aria-label={`Ubah ${item.title}`}
                                    >
                                        <Link href={edit(item.id)}>
                                            <Pencil />
                                        </Link>
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label={`Hapus ${item.title}`}
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    `Hapus pengumuman "${item.title}"?`,
                                                )
                                            ) {
                                                router.delete(
                                                    destroy.url(item.id),
                                                );
                                            }
                                        }}
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}

AnnouncementsIndex.layout = {
    breadcrumbs: [{ title: 'Pengumuman', href: '/admin/announcements' }],
};
