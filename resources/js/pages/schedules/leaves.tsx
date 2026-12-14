import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { LeaveRow } from '@/modules/schedules/types';

type Props = {
    team: { id: number; name: string };
    pending: LeaveRow[];
    decided: LeaveRow[];
    flash: string | null;
};

/** Izin of a team, for those who may approve it. */
export default function TeamLeaves({ team, pending, decided, flash }: Props) {
    const [notes, setNotes] = useState<Record<number, string>>({});
    const decide = (leave: LeaveRow, decision: 'approve' | 'reject') =>
        router.post(
            `/pelayanan/tim/${team.id}/izin/${leave.id}/putuskan`,
            { decision, note: notes[leave.id] ?? '' },
            { preserveScroll: true },
        );

    const tags = (leave: LeaveRow) => (
        <>
            {leave.isSudden && (
                <Badge className="bg-destructive text-white">Mendadak</Badge>
            )}
            {leave.isLate && !leave.isSudden && (
                <Badge variant="outline">Terlambat</Badge>
            )}
        </>
    );

    return (
        <>
            <Head title={`Izin ${team.name}`} />
            <div className="flex flex-1 flex-col gap-6 p-4">
                <Heading
                    title={`Izin ${team.name}`}
                    description="Setujui atau tolak izin. Izin yang disetujui membebaskan tugas di tanggal itu."
                />
                {flash && (
                    <p
                        role="status"
                        className="rounded-xl border border-green-600/30 bg-green-600/10 px-4 py-3 text-sm"
                    >
                        {flash}
                    </p>
                )}
                <section className="flex flex-col gap-3">
                    <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                        Menunggu
                    </h2>
                    {pending.length === 0 && (
                        <p className="text-sm text-muted-foreground">
                            Tidak ada izin yang menunggu.
                        </p>
                    )}
                    {pending.map((leave) => (
                        <div
                            key={leave.id}
                            className="flex flex-col gap-2 rounded-xl border p-4"
                        >
                            <div className="flex flex-wrap items-center gap-2">
                                <strong>{leave.name}</strong>
                                <span className="text-sm text-muted-foreground">
                                    {leave.range}
                                </span>
                                {tags(leave)}
                            </div>
                            <p className="text-sm">{leave.reason}</p>
                            <input
                                aria-label="Catatan"
                                placeholder="Catatan (wajib jika menolak)"
                                value={notes[leave.id] ?? ''}
                                onChange={(e) =>
                                    setNotes({
                                        ...notes,
                                        [leave.id]: e.target.value,
                                    })
                                }
                                className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                            />
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    onClick={() => decide(leave, 'approve')}
                                >
                                    Setujui
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={!notes[leave.id]?.trim()}
                                    onClick={() => decide(leave, 'reject')}
                                >
                                    Tolak
                                </Button>
                            </div>
                        </div>
                    ))}
                </section>
                <section className="flex flex-col gap-2">
                    <h2 className="font-condensed text-xs tracking-[0.2em] text-muted-foreground uppercase">
                        Sudah diputuskan
                    </h2>
                    {decided.map((leave) => (
                        <div
                            key={leave.id}
                            className="flex flex-wrap items-center gap-2 text-sm"
                        >
                            <strong>{leave.name}</strong>
                            <span className="text-muted-foreground">
                                {leave.range}
                            </span>
                            <Badge variant="outline">{leave.statusLabel}</Badge>
                            {tags(leave)}
                        </div>
                    ))}
                </section>
            </div>
        </>
    );
}

TeamLeaves.layout = {
    breadcrumbs: [{ title: 'Beranda Pelayanan', href: '/pelayanan' }],
};
