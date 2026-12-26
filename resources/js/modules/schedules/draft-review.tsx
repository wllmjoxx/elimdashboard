import { router } from '@inertiajs/react';
import { CircleAlert, CircleCheck, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { SectionHeader } from '@/components/page-header';
import { SegmentedTabs } from '@/components/segmented-tabs';
import { SelectField } from '@/components/select-field';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PeopleStats } from '@/modules/schedules/sheet-views';
import type { Draft, DraftRow, RosterData } from '@/modules/schedules/types';
import { stamp, teamUrl } from '@/modules/schedules/types';
import { ask } from '@/lib/ask';

type Member = { userId: number; name: string; level: string; email?: string };

const keys = (row: DraftRow) => row.people.map((person) => person.key);
const wrong = (row: DraftRow) =>
    row.error !== null || row.people.some((person) => person.status !== 'ok');

/**
 * The month's draft: every name can be changed here and is saved by itself
 * a moment later, so nothing is lost when the page is closed.
 */
export function DraftReview({
    teamId,
    roster,
    draft,
    members,
}: {
    teamId: number;
    roster: RosterData;
    draft: Draft;
    members: Member[];
}) {
    const [show, setShow] = useState<'all' | 'check' | 'empty'>('all');
    // Changes on their way to the server, by row.
    const [edits, setEdits] = useState<Record<string, string[]>>({});
    const [state, setState] = useState<'saved' | 'saving' | 'failed'>('saved');
    const [busy, setBusy] = useState(false);
    const pending = useRef<Record<string, string[]>>({});
    const timer = useRef<number | undefined>(undefined);
    const published = roster.status === 'published';

    const flush = () => {
        const sent = pending.current;

        if (Object.keys(sent).length === 0) {
            return;
        }

        pending.current = {};
        router.put(
            teamUrl(teamId, '/draf', roster.month),
            {
                rows: Object.entries(sent).map(([code, people]) => ({
                    code,
                    people,
                })),
            },
            {
                preserveScroll: true,
                preserveState: true,
                only: ['draft', 'errors'],
                onSuccess: () => {
                    setEdits((now) =>
                        Object.fromEntries(
                            Object.entries(now).filter(
                                ([code, people]) => sent[code] !== people,
                            ),
                        ),
                    );
                    setState(
                        Object.keys(pending.current).length
                            ? 'saving'
                            : 'saved',
                    );
                },
                onError: () => {
                    pending.current = { ...sent, ...pending.current };
                    setState('failed');
                },
                onNetworkError: () => {
                    pending.current = { ...sent, ...pending.current };
                    setState('failed');
                },
            },
        );
    };
    const latest = useRef(flush);

    useEffect(() => {
        latest.current = flush;
    });

    // Leaving with a change not sent yet: ask, as forms do.
    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (Object.keys(pending.current).length) {
                event.preventDefault();
            }
        };
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    const change = (code: string, people: string[]) => {
        pending.current[code] = people;
        setEdits((now) => ({ ...now, [code]: people }));
        setState('saving');
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => latest.current(), 500);
    };

    // "Andrew (Raya 2, Komisi 1)": who already serves often this month.
    const counts = new Map(draft.people.map((p) => [p.userId, p]));
    const count = (m: Member) => {
        const own = counts.get(m.userId);

        return `${m.name} (Raya ${own?.raya.total ?? 0}, Komisi ${own?.komisi.total ?? 0})`;
    };
    const byKey = new Map(
        members.map((m) => [m.email?.toLowerCase() ?? '', m.name]),
    );
    const settled = state === 'saved';

    const apply = async (send: boolean) => {
        if (
            send &&
            draft.clashes > 0 &&
            !(await ask(
                `${draft.clashes} orang memiliki jadwal yang bentrok pada hari yang sama. Tetap kirim?`,
                'Tetap kirim',
                false,
            ))
        ) {
            return;
        }

        setBusy(true);
        router.post(
            teamUrl(teamId, '/draf/simpan', roster.month),
            { send },
            { preserveScroll: true, onFinish: () => setBusy(false) },
        );
    };

    const events = draft.events
        .map((event) => ({
            ...event,
            rows: draft.rows.filter(
                (row) =>
                    row.eventId === event.id &&
                    (show === 'all' ||
                        (show === 'check'
                            ? wrong(row)
                            : row.people.length < row.needed)),
            ),
        }))
        .filter((event) => event.rows.length > 0);
    const toCheck = draft.rows.filter(wrong).length;

    return (
        <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <SectionHeader
                    title="Tinjau draf"
                    description={
                        <span
                            className={cn(
                                'inline-flex items-center gap-1.5',
                                state === 'failed' && 'text-destructive',
                            )}
                            aria-live="polite"
                        >
                            {state === 'failed' ? (
                                <CircleAlert className="size-4" />
                            ) : (
                                <CircleCheck className="size-4" />
                            )}
                            {state === 'saving' && 'Menyimpan…'}
                            {state === 'saved' &&
                                `Tersimpan otomatis ${stamp(draft.savedAt) ?? ''}${draft.savedBy ? ` oleh ${draft.savedBy}` : ''}`}
                            {state === 'failed' && (
                                <>
                                    Belum tersimpan.{' '}
                                    <button
                                        type="button"
                                        className="font-medium underline"
                                        onClick={() => {
                                            setState('saving');
                                            latest.current();
                                        }}
                                    >
                                        Coba lagi
                                    </button>
                                </>
                            )}
                        </span>
                    }
                />
                <SegmentedTabs
                    tabs={[
                        { key: 'all', title: 'Semua' },
                        {
                            key: 'check',
                            title: `Perlu diperiksa${toCheck ? ` (${toCheck})` : ''}`,
                        },
                        {
                            key: 'empty',
                            title: `Kosong${draft.empty ? ` (${draft.empty})` : ''}`,
                        },
                    ]}
                    value={show}
                    onChange={setShow}
                />
            </div>

            {events.length === 0 && (
                <p className="panel px-5 py-8 text-center text-sm text-muted-foreground">
                    {show === 'check'
                        ? 'Tidak ada yang perlu diperiksa.'
                        : 'Semua posisi sudah terisi.'}
                </p>
            )}

            <div className="grid items-start gap-4 lg:grid-cols-2">
                {events.map((event) => (
                    <article key={event.id} className="panel p-4 sm:p-5">
                        <header className="mb-3 flex items-baseline justify-between gap-3">
                            <div>
                                <p className="font-semibold">{event.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    {event.regular ? '' : 'Komisi · '}
                                    {event.dateLabel}
                                </p>
                            </div>
                            <p className="text-sm text-muted-foreground tabular-nums">
                                {event.startsAt.replace(':', '.')}
                            </p>
                        </header>
                        <ul className="divide-y overflow-hidden rounded-xl bg-muted">
                            {event.rows.map((row) => {
                                const people = edits[row.code] ?? keys(row);
                                const notes = settled
                                    ? [
                                          ...(row.error ? [row.error] : []),
                                          ...row.people.flatMap((person) =>
                                              person.message
                                                  ? [
                                                        `${person.name} (${person.message})`,
                                                    ]
                                                  : [],
                                          ),
                                      ]
                                    : [];
                                const options = members
                                    .filter(
                                        (m) =>
                                            m.email &&
                                            !people.includes(
                                                m.email.toLowerCase(),
                                            ),
                                    )
                                    .map((m) => ({
                                        value: m.email!.toLowerCase(),
                                        label: count(m),
                                    }));

                                return (
                                    <li
                                        key={row.code}
                                        className="flex flex-col gap-1.5 px-4 py-3"
                                    >
                                        <div className="flex items-start gap-3">
                                            <p className="w-32 shrink-0 pt-1 text-sm text-muted-foreground">
                                                {row.position}
                                            </p>
                                            <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
                                                {people.map((key) => {
                                                    const person =
                                                        row.people.find(
                                                            (p) =>
                                                                p.key === key,
                                                        );
                                                    const name =
                                                        person?.name ??
                                                        byKey.get(key) ??
                                                        key;

                                                    return (
                                                        <span
                                                            key={key}
                                                            className={cn(
                                                                'inline-flex items-center gap-1 rounded-full bg-card py-1 pr-1 pl-3 text-sm font-medium',
                                                                settled &&
                                                                    (person?.status ===
                                                                        'error' ||
                                                                        person?.status ===
                                                                            'clash') &&
                                                                    'bg-destructive/12 text-destructive',
                                                            )}
                                                        >
                                                            {name}
                                                            <button
                                                                type="button"
                                                                aria-label={`Hapus ${name}`}
                                                                className="grid size-6 place-items-center rounded-full hover:bg-foreground/10"
                                                                onClick={() =>
                                                                    change(
                                                                        row.code,
                                                                        people.filter(
                                                                            (
                                                                                k,
                                                                            ) =>
                                                                                k !==
                                                                                key,
                                                                        ),
                                                                    )
                                                                }
                                                            >
                                                                <X className="size-3.5" />
                                                            </button>
                                                        </span>
                                                    );
                                                })}
                                                {people.length < row.needed && (
                                                    <SelectField
                                                        size="sm"
                                                        className="h-8 w-40 rounded-full bg-card text-sm"
                                                        value=""
                                                        placeholder="Pilih nama"
                                                        aria-label={`Pilih petugas ${row.position}, ${event.name} ${event.dateLabel}`}
                                                        options={options}
                                                        onChange={(value) =>
                                                            value &&
                                                            change(row.code, [
                                                                ...people,
                                                                value,
                                                            ])
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </div>
                                        {notes.map((note) => (
                                            <p
                                                key={note}
                                                className="text-right text-xs text-destructive"
                                            >
                                                {note}
                                            </p>
                                        ))}
                                    </li>
                                );
                            })}
                        </ul>
                    </article>
                ))}
            </div>

            <PeopleStats
                label={roster.label}
                weeks={roster.weeks}
                people={draft.people}
            />

            <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-2xl frost p-3 pl-5">
                <p className="mr-auto text-sm">
                    {draft.errors > 0
                        ? `${draft.errors} nama harus diperbaiki dulu`
                        : draft.clashes > 0
                          ? `${draft.clashes} orang memiliki jadwal bentrok`
                          : draft.empty > 0
                            ? `${draft.empty} posisi belum terisi`
                            : 'Semua posisi terisi, tidak ada jadwal yang bentrok'}
                </p>
                <Button
                    variant="ghost"
                    disabled={busy}
                    onClick={async () =>
                        (await ask(
                            'Buang draf ini? Jadwal yang sudah tersimpan tidak berubah.',
                            'Buang',
                        )) &&
                        router.delete(teamUrl(teamId, '/draf', roster.month), {
                            preserveScroll: true,
                        })
                    }
                >
                    Buang draf
                </Button>
                <Button
                    variant={published ? 'default' : 'outline'}
                    disabled={busy || !settled || draft.errors > 0}
                    onClick={() => apply(false)}
                >
                    {published ? 'Simpan perubahan' : 'Simpan saja'}
                </Button>
                {!published && (
                    <Button
                        disabled={busy || !settled || draft.errors > 0}
                        onClick={() => apply(true)}
                    >
                        <Send />
                        {roster.can.submitPublishes
                            ? 'Setujui & terbitkan'
                            : 'Kirim untuk disetujui'}
                    </Button>
                )}
            </div>
        </section>
    );
}
