import { Head, Link, router } from '@inertiajs/react';
import { CalendarDays, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { PageHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EventCalendar } from '@/modules/events/calendar';
import type { CalendarView } from '@/modules/events/calendar';
import type { PublicEvent } from '@/modules/events/types';
import { create, destroy, edit } from '@/routes/events';

type Row = PublicEvent & { isPublished: boolean };

type Props = {
    events: Row[];
    flash: string | null;
};

const stateVariant = {
    ongoing: 'default',
    upcoming: 'secondary',
    past: 'outline',
} as const;

/** Admin › Kegiatan: every event of the branch, newest first. */
export default function EventsIndex({ events, flash }: Props) {
    const [view, setView] = useState<CalendarView | 'list'>('month');

    return (
        <>
            <Head title="Kegiatan" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <PageHeader
                    icon={CalendarDays}
                    title="Kegiatan"
                    description="Tampil di Beranda dan halaman Kegiatan."
                    actions={
                        <>
                            <Button asChild>
                                <Link href={create()}>
                                    <Plus />
                                    Kegiatan baru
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

                <SegmentedTabs
                    tabs={[
                        { key: 'month', title: 'Bulan' },
                        { key: 'week', title: 'Minggu' },
                        { key: 'day', title: 'Hari' },
                        { key: 'list', title: 'Daftar' },
                    ]}
                    value={view}
                    onChange={setView}
                />

                {view !== 'list' ? (
                    <EventCalendar
                        events={events}
                        view={view}
                        onView={setView}
                        href={(event) => edit.url(event.id)}
                    />
                ) : events.length === 0 ? (
                    <EmptyState
                        icon={CalendarDays}
                        title="Belum ada kegiatan"
                    />
                ) : (
                    <ul className="grid gap-3">
                        {events.map((event) => (
                            <li
                                key={event.id}
                                className="flex flex-col gap-4 panel p-4 sm:flex-row sm:items-center sm:px-5"
                            >
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant={stateVariant[event.state]}
                                        >
                                            {event.stateLabel}
                                        </Badge>
                                        {!event.isPublished && (
                                            <Badge variant="outline">
                                                Disembunyikan
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="mt-2 truncate text-base font-semibold tracking-tight">
                                        {event.title}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                        {event.dateLabel} · {event.timeLabel}
                                        {event.placeLabel &&
                                            ` · ${event.placeLabel}`}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1">
                                    {event.isPublished && (
                                        <Button
                                            asChild
                                            size="icon"
                                            variant="ghost"
                                            aria-label="Lihat di situs"
                                        >
                                            <a
                                                href={event.url}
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
                                        aria-label={`Ubah ${event.title}`}
                                    >
                                        <Link href={edit(event.id)}>
                                            <Pencil />
                                        </Link>
                                    </Button>
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        aria-label={`Hapus ${event.title}`}
                                        onClick={() => {
                                            if (
                                                window.confirm(
                                                    `Hapus kegiatan "${event.title}"?`,
                                                )
                                            ) {
                                                router.delete(
                                                    destroy.url(event.id),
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

EventsIndex.layout = {
    breadcrumbs: [{ title: 'Kegiatan', href: '/admin/events' }],
};
